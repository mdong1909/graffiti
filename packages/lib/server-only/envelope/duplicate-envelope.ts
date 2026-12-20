import { db } from '@graffiti/db';
import { DocumentSource, EnvelopeType, WebhookTriggerEvents } from '@graffiti/db/enums';
import {
  documentAuditLogs,
  documentDatas,
  documentMetas,
  envelopeContents,
  envelopeItems,
  envelopes,
  fields,
  recipients,
} from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import pMap from 'p-map';
import { omit } from 'remeda';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../types/document-audit-logs';
import { ZSignatureLevelSchema } from '../../types/signature-level';
import { mapEnvelopeToWebhookDocumentPayload, ZWebhookDocumentSchema } from '../../types/webhook-payload';
import type { ApiRequestMetadata } from '../../universal/extract-request-metadata';
import { nanoid, prefixedId } from '../../universal/id';
import type { CreateDocumentAuditLogDataResponse } from '../../utils/document-audit-logs';
import { createDocumentAuditLogData } from '../../utils/document-audit-logs';
import type { EnvelopeIdOptions } from '../../utils/envelope';
import { buildEnvelopeContentCopyData } from '../../utils/envelope-content';
import { getEnvelopeWhere } from '../envelope/get-envelope-by-id';
import { incrementDocumentId, incrementTemplateId } from '../envelope/increment-id';
import { assertOrganisationRatesAndLimits } from '../rate-limit/assert-organisation-rates-and-limits';
import { resolveSignatureLevel } from '../signature-level/resolve-signature-level';
import { triggerWebhook } from '../webhooks/trigger/trigger-webhook';

export interface DuplicateEnvelopeOptions {
  id: EnvelopeIdOptions;
  userId: number;
  teamId: number;
  requestMetadata: ApiRequestMetadata;
  overrides?: {
    includeRecipients?: boolean;
    includeFields?: boolean;
    includeContents?: boolean;
  };
}

export const duplicateEnvelope = async ({
  id,
  userId,
  teamId,
  requestMetadata,
  overrides,
}: DuplicateEnvelopeOptions) => {
  const { includeRecipients = true, includeFields = true, includeContents = true } = overrides ?? {};

  const { envelopeWhere, team } = await getEnvelopeWhere({
    id,
    type: null,
    userId,
    teamId,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    columns: {
      id: true,
      type: true,
      title: true,
      userId: true,
      internalVersion: true,
      signatureLevel: true,
      templateType: true,
      publicTitle: true,
      publicDescription: true,
      authOptions: true,
      visibility: true,
      teamId: true,
    },
    with: {
      envelopeItems: {
        with: {
          documentData: {
            columns: {
              data: true,
              initialData: true,
              type: true,
            },
          },
        },
      },
      documentMeta: true,
      contents: true,
      recipients: {
        columns: {
          email: true,
          name: true,
          role: true,
          signingOrder: true,
        },
        with: {
          fields: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Document not found',
    });
  }

  const targetType = envelope.type;

  // Enforce the organisation document-creation limit before creating the duplicate.
  if (targetType === EnvelopeType.DOCUMENT) {
    await assertOrganisationRatesAndLimits({
      organisationId: team.organisationId,
      type: 'document',
      count: 1,
    });
  }

  const [{ legacyNumberId, secondaryId }, createdDocumentMeta] = await Promise.all([
    targetType === EnvelopeType.DOCUMENT
      ? incrementDocumentId().then(({ documentId, formattedDocumentId }) => ({
          legacyNumberId: documentId,
          secondaryId: formattedDocumentId,
        }))
      : incrementTemplateId().then(({ templateId, formattedTemplateId }) => ({
          legacyNumberId: templateId,
          secondaryId: formattedTemplateId,
        })),
    db
      .insert(documentMetas)
      .values({
        ...omit(envelope.documentMeta, ['id']),
        emailSettings: envelope.documentMeta.emailSettings || undefined,
      })
      .returning()
      .then(([documentMeta]) => documentMeta),
  ]);

  const duplicatedTemplateType =
    envelope.templateType === 'ORGANISATION' && envelope.teamId !== teamId
      ? 'PRIVATE'
      : (envelope.templateType ?? undefined);

  // The source level is a free-form TEXT column — parse defensively before
  // handing to the resolver. Coerce (not strict) because instance mode may have
  // changed since the source envelope was created.
  const duplicatedSignatureLevel = resolveSignatureLevel({
    requested: ZSignatureLevelSchema.parse(envelope.signatureLevel),
    strict: false,
  });

  const [createdEnvelope] = await db
    .insert(envelopes)
    .values({
      id: prefixedId('envelope'),
      secondaryId,
      type: targetType,
      internalVersion: envelope.internalVersion,
      signatureLevel: duplicatedSignatureLevel,
      userId,
      teamId,
      title: `${envelope.title} (copy)`,
      documentMetaId: createdDocumentMeta.id,
      authOptions: envelope.authOptions || undefined,
      visibility: envelope.visibility,
      templateType: duplicatedTemplateType,
      publicTitle: envelope.publicTitle ?? undefined,
      publicDescription: envelope.publicDescription ?? undefined,
      source: targetType === EnvelopeType.DOCUMENT ? DocumentSource.DOCUMENT : DocumentSource.TEMPLATE,
    })
    .returning();

  // A new envelope has no recipients yet.
  const duplicatedEnvelope = {
    ...createdEnvelope,
    recipients: [],
    documentMeta: createdDocumentMeta,
  };

  // Key = original envelope item ID
  // Value = duplicated envelope item ID.
  const oldEnvelopeItemToNewEnvelopeItemIdMap: Record<string, string> = {};

  // Duplicate the envelope items.
  await Promise.all(
    envelope.envelopeItems.map(async (envelopeItem) => {
      const [duplicatedDocumentData] = await db
        .insert(documentDatas)
        .values({
          type: envelopeItem.documentData.type,
          data: envelopeItem.documentData.initialData,
          initialData: envelopeItem.documentData.initialData,
        })
        .returning();

      const [duplicatedEnvelopeItem] = await db
        .insert(envelopeItems)
        .values({
          id: prefixedId('envelope_item'),
          title: envelopeItem.title,
          order: envelopeItem.order,
          envelopeId: duplicatedEnvelope.id,
          documentDataId: duplicatedDocumentData.id,
        })
        .returning();

      oldEnvelopeItemToNewEnvelopeItemIdMap[envelopeItem.id] = duplicatedEnvelopeItem.id;
    }),
  );

  const auditLogs: Array<CreateDocumentAuditLogDataResponse> = [];

  const isAuditLogRequired = duplicatedEnvelope.type === EnvelopeType.DOCUMENT;

  if (isAuditLogRequired) {
    auditLogs.push(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CREATED,
        envelopeId: duplicatedEnvelope.id,
        metadata: requestMetadata,
        data: {
          title: duplicatedEnvelope.title,
          source: {
            type: DocumentSource.DOCUMENT,
          },
        },
      }),
    );
  }

  if (includeRecipients) {
    const duplicatedRecipients = await pMap(
      envelope.recipients,
      async (recipient) => {
        const [createdRecipient] = await db
          .insert(recipients)
          .values({
            envelopeId: duplicatedEnvelope.id,
            email: recipient.email.toLowerCase(),
            name: recipient.name,
            role: recipient.role,
            signingOrder: recipient.signingOrder,
            token: nanoid(),
          })
          .returning();

        const createdFields =
          includeFields && recipient.fields.length > 0
            ? await db
                .insert(fields)
                .values(
                  recipient.fields.map((field) => ({
                    envelopeId: duplicatedEnvelope.id,
                    envelopeItemId: oldEnvelopeItemToNewEnvelopeItemIdMap[field.envelopeItemId],
                    recipientId: createdRecipient.id,
                    type: field.type,
                    page: field.page,
                    positionX: field.positionX,
                    positionY: field.positionY,
                    width: field.width,
                    height: field.height,
                    customText: '',
                    inserted: false,
                    fieldMeta: field.fieldMeta ?? undefined,
                    groupId: field.groupId,
                    externalId: field.externalId,
                  })),
                )
                .returning()
            : [];

        return {
          ...createdRecipient,
          fields: createdFields,
        };
      },
      { concurrency: 5 },
    );

    if (isAuditLogRequired) {
      const fieldAuditLogs = duplicatedRecipients.flatMap((recipient) =>
        recipient.fields.map((field) =>
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_CREATED,
            envelopeId: duplicatedEnvelope.id,
            metadata: requestMetadata,
            data: {
              fieldId: field.secondaryId,
              fieldRecipientEmail: recipient.email,
              fieldRecipientId: recipient.id,
              fieldType: field.type,
            },
          }),
        ),
      );

      auditLogs.push(...fieldAuditLogs);
    }
  }

  if (includeContents) {
    const contentsToCreate = buildEnvelopeContentCopyData({
      contents: envelope.contents,
      envelopeId: duplicatedEnvelope.id,
      envelopeItemIdMap: oldEnvelopeItemToNewEnvelopeItemIdMap,
    });

    if (contentsToCreate.length > 0) {
      await db.insert(envelopeContents).values(contentsToCreate);
    }

    if (isAuditLogRequired) {
      const contentsAuditLogs = contentsToCreate.map((content) =>
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_CREATED,
          envelopeId: duplicatedEnvelope.id,
          metadata: requestMetadata,
          data: {
            contentId: content.id,
            contentType: content.contentMeta.type,
            envelopeItemId: content.envelopeItemId,
            contentMeta: content.contentMeta,
            dataContentId: content.dataContentId ?? null,
          },
        }),
      );

      auditLogs.push(...contentsAuditLogs);
    }
  }

  if (auditLogs.length > 0) {
    await db.insert(documentAuditLogs).values(auditLogs);
  }

  if (duplicatedEnvelope.type === EnvelopeType.DOCUMENT) {
    const refetchedEnvelope = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, duplicatedEnvelope.id),
      with: {
        documentMeta: true,
        recipients: true,
      },
    });

    if (!refetchedEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Duplicated envelope not found',
      });
    }

    await triggerWebhook({
      event: WebhookTriggerEvents.DOCUMENT_CREATED,
      data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(refetchedEnvelope)),
      userId,
      teamId,
    });
  }

  return {
    id: duplicatedEnvelope.id,
    envelope: duplicatedEnvelope,
    legacyId: {
      type: duplicatedEnvelope.type,
      id: legacyNumberId,
    },
  };
};
