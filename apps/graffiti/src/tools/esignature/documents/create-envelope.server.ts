import { assignOmittedRecipientSigningOrders } from "@graffiti/server/recipient/assign-omitted-recipient-signing-orders.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { nanoid, prefixedId } from "@graffiti/shared/id.ts";
import type { TemplateType } from "@graffiti/shared/records/enums.ts";
import {
  DocumentSource,
  EnvelopeType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { DocumentMeta } from "@graffiti/shared/records/rows.ts";
import { assertCompatibleRecipientGrouping } from "@graffiti/shared/signature-level/assert-compatible-recipient-grouping.ts";
import { resolveSignatureLevel } from "@graffiti/shared/signature-level/resolve-signature-level.ts";
import { ZDefaultRecipientsSchema } from "@graffiti/shared/types/default-recipients.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAccessAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import type { TDocumentFormValues } from "@graffiti/shared/types/document-form-values.ts";
import type { TFieldAndMeta } from "@graffiti/shared/types/field-meta.ts";
import type { TSignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import type { CreateDocumentAuditLogDataResponse } from "@graffiti/shared/utils/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import {
  createDocumentAuthOptions,
  createRecipientAuthOptions,
} from "@graffiti/shared/utils/document-auth.ts";
import { extractDerivedDocumentMeta } from "@graffiti/shared/utils/document.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  documentMetas,
  envelopeItems,
  envelopes,
  fields,
  recipients,
  teams,
} from "../../../../db/schema/index";
import { getTeamSettings } from "../../../server/team/get-team-settings";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import { assertUserNotDisabledById } from "../../../server/user/assert-user-not-disabled";
import { findUserByProvidedEmail } from "../../../server/user/find-user-by-provided-email";
import { linkRecipientsToAccounts } from "../signing/link-recipients.server";
import { linkFile } from "./link-file.server";
import type { ItemFile } from "./link-file.server";
import { canSendInTeam } from "./team-membership.server";

type CreateEnvelopeRecipientFieldOptions = TFieldAndMeta & {
  page: number;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
};

type CreateEnvelopeRecipientOptions = {
  email: string;
  name: string;
  role: RecipientRole;
  signingOrder?: number;
  accessAuth?: Array<TDocumentAccessAuthTypes>;
  fields?: Array<CreateEnvelopeRecipientFieldOptions>;
};

export type CreateEnvelopeOptions = {
  userId: number;
  teamId: number;
  data: {
    type: EnvelopeType;
    title: string;
    pdf: {
      title?: string;
      documentDataId: string;
      file: ItemFile;
    };
    formValues?: TDocumentFormValues;

    userTimezone?: string;

    templateType?: TemplateType;
    publicTitle?: string;
    publicDescription?: string;

    globalAccessAuth?: Array<TDocumentAccessAuthTypes>;
    recipients?: Array<CreateEnvelopeRecipientOptions>;
    delegatedDocumentOwner?: string;
    signatureLevel?: TSignatureLevel;
  };

  meta?: Partial<Omit<DocumentMeta, "id">>;
  requestMetadata: ApiRequestMetadata;
};

export const createEnvelope = async ({
  userId,
  teamId,
  data,
  meta,
  requestMetadata,
}: CreateEnvelopeOptions) => {
  // Refuse to create on behalf of a disabled account. Guards every route that
  // funnels through here (document.create, envelope.use) and the seed/job paths.
  await assertUserNotDisabledById({ userId });

  const {
    type,
    title,
    pdf,
    formValues,
    userTimezone,
    templateType,
    globalAccessAuth,
    publicTitle,
    publicDescription,
    delegatedDocumentOwner,
    signatureLevel: requestedSignatureLevel,
  } = data;

  const signatureLevel = resolveSignatureLevel({
    requested: requestedSignatureLevel,
    strict: true,
  });

  const team = await db.query.teams.findFirst({
    where: and(eq(teams.id, teamId), canSendInTeam(userId)),
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  // Only documents count towards the team's stats, not templates.
  if (type === EnvelopeType.DOCUMENT) {
    await recordTeamUsage({
      teamId: team.id,
      type: "document",
      count: 1,
    });
  }

  const settings = await getTeamSettings({
    userId,
    teamId,
  });

  const authOptions = createDocumentAuthOptions({
    globalAccessAuth: globalAccessAuth || [],
  });

  const parsedDefaultRecipients = settings.defaultRecipients
    ? ZDefaultRecipientsSchema.parse(settings.defaultRecipients)
    : [];

  const defaultRecipients: Array<CreateEnvelopeRecipientOptions> = parsedDefaultRecipients.map(
    (recipient) => ({
      email: recipient.email,
      name: recipient.name,
      role: recipient.role,
    }),
  );

  const requestedRecipients = [...(data.recipients ?? []), ...defaultRecipients].map(
    (recipient) => ({
      ...recipient,
      email: recipient.email.toLowerCase(),
    }),
  );

  assertCompatibleRecipientGrouping({ signatureLevel, recipients: requestedRecipients });

  const recipientsToCreate = assignOmittedRecipientSigningOrders({
    recipients: requestedRecipients,
  });

  // userTimezone is last because it's always passed in regardless of the team/team settings
  // for uploads from the frontend
  const timezoneToUse = meta?.timezone || settings.documentTimezone || userTimezone;

  const getValidatedDelegatedOwner = async () => {
    if (
      !settings.delegateDocumentOwnership ||
      !delegatedDocumentOwner ||
      requestMetadata.source === "app"
    ) {
      return null;
    }

    const delegatedOwner = await findUserByProvidedEmail({ email: delegatedDocumentOwner });

    if (!delegatedOwner) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Delegated document owner must be a member who can send documents",
      });
    }

    const isTeamMember = await db.query.teams.findFirst({
      where: and(eq(teams.id, teamId), canSendInTeam(delegatedOwner.id)),
    });

    if (!isTeamMember) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Delegated document owner must be a member who can send documents",
      });
    }

    return delegatedOwner;
  };

  const [documentMeta, delegatedOwner] = await Promise.all([
    db
      .insert(documentMetas)
      .values(
        extractDerivedDocumentMeta(
          settings,
          {
            ...meta,
            timezone: timezoneToUse,
          },
          signatureLevel,
        ),
      )
      .returning()
      .then(([createdDocumentMeta]) => createdDocumentMeta),
    getValidatedDelegatedOwner(),
  ]);
  const envelopeOwnerId = delegatedOwner?.id ?? userId;

  const createdEnvelope = await db.transaction(async (tx) => {
    const [envelope] = await tx
      .insert(envelopes)
      .values({
        id: prefixedId("envelope"),
        type,
        title,
        signatureLevel,
        qrToken: prefixedId("qr"),
        userId: envelopeOwnerId,
        teamId,
        authOptions,
        formValues,
        source: type === EnvelopeType.DOCUMENT ? DocumentSource.DOCUMENT : DocumentSource.TEMPLATE,
        documentMetaId: documentMeta.id,

        // Template specific fields.
        templateType: type === EnvelopeType.TEMPLATE ? templateType : undefined,
        publicTitle: type === EnvelopeType.TEMPLATE ? publicTitle : undefined,
        publicDescription: type === EnvelopeType.TEMPLATE ? publicDescription : undefined,
      })
      .returning();

    // Checked after the insert, which waits for a membership being ended: that moves the sender's open documents to
    // an admin, and must not miss this one.
    await assertUserNotDisabledById({ userId: envelopeOwnerId, client: tx });

    const [envelopeItem] = await tx
      .insert(envelopeItems)
      .values({
        id: prefixedId("envelope_item"),
        envelopeId: envelope.id,
        title: pdf.title || title,
        documentDataId: pdf.documentDataId,
        fileId: await linkFile(tx, {
          teamId,
          uploadedById: userId,
          file: pdf.file,
        }),
      })
      .returning();

    await Promise.all(
      recipientsToCreate.map(async (recipient) => {
        const recipientAuthOptions = createRecipientAuthOptions({
          accessAuth: recipient.accessAuth ?? [],
        });

        const recipientFieldsToCreate = (recipient.fields || []).map((field) => ({
          envelopeId: envelope.id,
          envelopeItemId: envelopeItem.id,
          type: field.type,
          page: field.page,
          positionX: String(field.positionX),
          positionY: String(field.positionY),
          width: String(field.width),
          height: String(field.height),
          customText: "",
          inserted: false,
          fieldMeta: field.fieldMeta || undefined,
        }));

        const [createdRecipient] = await tx
          .insert(recipients)
          .values({
            envelopeId: envelope.id,
            name: recipient.name,
            email: recipient.email,
            role: recipient.role,
            signingOrder: recipient.signingOrder,
            token: nanoid(),
            sendStatus: recipient.role === RecipientRole.CC ? SendStatus.SENT : SendStatus.NOT_SENT,
            signingStatus:
              recipient.role === RecipientRole.CC ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
            authOptions: recipientAuthOptions,
          })
          .returning({ id: recipients.id });

        if (recipientFieldsToCreate.length > 0) {
          await tx.insert(fields).values(
            recipientFieldsToCreate.map((field) => ({
              ...field,
              recipientId: createdRecipient.id,
            })),
          );
        }
      }),
    );

    await linkRecipientsToAccounts(tx, eq(recipients.envelopeId, envelope.id));

    const createdEnvelope = await tx.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      with: {
        documentMeta: true,
        recipients: true,
        fields: true,
        envelopeItems: {
          with: {
            documentData: true,
          },
        },
      },
    });

    if (!createdEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Envelope not found",
      });
    }

    // Only create audit logs for documents.
    if (type === EnvelopeType.DOCUMENT) {
      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CREATED,
          envelopeId: envelope.id,
          user: {
            id: envelopeOwnerId,
          },
          metadata: requestMetadata,
          data: {
            title,
            source: {
              type: DocumentSource.DOCUMENT,
            },
          },
        }),
      );

      // Create audit log for delegated owner if validation passed
      if (delegatedOwner) {
        await tx.insert(documentAuditLogs).values(
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELEGATED_OWNER_CREATED,
            envelopeId: envelope.id,
            user: {
              id: userId,
            },
            metadata: requestMetadata,
            data: {
              delegatedOwnerName: delegatedOwner.name,
              delegatedOwnerEmail: delegatedOwner.email,
              teamName: team.name,
            },
          }),
        );
      }

      const fieldAuditLogs: Array<CreateDocumentAuditLogDataResponse> = createdEnvelope.fields.map(
        (field) => {
          const fieldRecipient = createdEnvelope.recipients.find(
            (recipient) => recipient.id === field.recipientId,
          );

          if (!fieldRecipient) {
            throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
              message: `Recipient ${field.recipientId} not found for field ${field.id}`,
            });
          }

          return createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_CREATED,
            envelopeId: envelope.id,
            metadata: requestMetadata,
            data: {
              fieldId: field.id,
              fieldRecipientEmail: fieldRecipient.email,
              fieldRecipientId: fieldRecipient.id,
              fieldType: field.type,
            },
          });
        },
      );

      if (fieldAuditLogs.length > 0) {
        await tx.insert(documentAuditLogs).values(fieldAuditLogs);
      }
    }

    return createdEnvelope;
  });

  return createdEnvelope;
};
