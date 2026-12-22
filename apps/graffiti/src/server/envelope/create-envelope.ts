import { toBuffer } from "@graffiti/server/buffer.ts";
import type { PlaceholderInfo } from "@graffiti/server/pdf/auto-place-fields.ts";
import { convertPlaceholdersToFieldInputs } from "@graffiti/server/pdf/auto-place-fields.ts";
import { findRecipientByPlaceholder } from "@graffiti/server/pdf/helpers.ts";
import { normalizePdf as makeNormalizedPdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { assignOmittedRecipientSigningOrders } from "@graffiti/server/recipient/assign-omitted-recipient-signing-orders.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { generateDatabaseId, nanoid, prefixedId } from "@graffiti/shared/id.ts";
import type { DocumentVisibility, TemplateType } from "@graffiti/shared/records/enums.ts";
import {
  DocumentSource,
  EnvelopeType,
  FolderType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { DocumentMeta } from "@graffiti/shared/records/rows.ts";
import { assertCompatibleRecipientGrouping } from "@graffiti/shared/signature-level/assert-compatible-recipient-grouping.ts";
import { assertCompatibleRecipientRole } from "@graffiti/shared/signature-level/assert-compatible-recipient-role.ts";
import { resolveSignatureLevel } from "@graffiti/shared/signature-level/resolve-signature-level.ts";
import { ZDefaultRecipientsSchema } from "@graffiti/shared/types/default-recipients.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type {
  TDocumentAccessAuthTypes,
  TDocumentActionAuthTypes,
  TRecipientAccessAuthTypes,
  TRecipientActionAuthTypes,
} from "@graffiti/shared/types/document-auth.ts";
import type { TDocumentFormValues } from "@graffiti/shared/types/document-form-values.ts";
import type { TEnvelopeAttachmentType } from "@graffiti/shared/types/envelope-attachment.ts";
import { ZEnvelopeContentMetaSchema } from "@graffiti/shared/types/envelope-content-meta.ts";
import type { TEnvelopeContentMetaInput } from "@graffiti/shared/types/envelope-content-meta.ts";
import type { TFieldAndMeta } from "@graffiti/shared/types/field-meta.ts";
import type { TSignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import type { CreateDocumentAuditLogDataResponse } from "@graffiti/shared/utils/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import {
  createDocumentAuthOptions,
  createRecipientAuthOptions,
} from "@graffiti/shared/utils/document-auth.ts";
import { extractDerivedDocumentMeta } from "@graffiti/shared/utils/document.ts";
import {
  assertFieldGroupAllowedForType,
  assertFieldGroupsValid,
} from "@graffiti/shared/utils/field-groups.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  documentAuditLogs,
  documentDatas,
  documentMetas,
  envelopeAttachments,
  envelopeContents,
  envelopeItems as envelopeItemsTable,
  envelopes,
  fields,
  folders,
  recipients,
  teams,
} from "../../../db/schema/index";
import { getTeamSettings } from "../team/get-team-settings";
import { recordTeamUsage } from "../team/record-team-usage";
import { putPdfFileServerSide } from "../upload/put-file";
import { assertUserNotDisabledById } from "../user/assert-user-not-disabled";
import { findUserByProvidedEmail } from "../user/find-user-by-provided-email";
import { triggerWebhook } from "../webhooks/trigger/trigger-webhook";
import { isTeamMemberCondition } from "./team-membership";

type CreateEnvelopeRecipientFieldOptions = TFieldAndMeta & {
  documentDataId: string;
  page: number;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  groupId?: string | null;
  externalId?: string | null;
};

type CreateEnvelopeRecipientOptions = {
  email: string;
  name: string;
  role: RecipientRole;
  signingOrder?: number;
  accessAuth?: Array<TRecipientAccessAuthTypes>;
  actionAuth?: Array<TRecipientActionAuthTypes>;
  fields?: Array<CreateEnvelopeRecipientFieldOptions>;
};

type CreateEnvelopeContentOptions = {
  documentDataId: string;

  contentMeta: TEnvelopeContentMetaInput;

  /**
   * Must be one the caller has just created for this envelope, since it is
   * attached as is. Never pass an ID taken from a request here.
   */
  dataContentId: string | null;
};

export type CreateEnvelopeOptions = {
  userId: number;
  teamId: number;
  normalizePdf?: boolean;
  data: {
    type: EnvelopeType;
    title: string;
    externalId?: string;
    envelopeItems: Array<{
      title?: string;
      documentDataId: string;
      order?: number;
      placeholders?: Array<PlaceholderInfo>;
    }>;
    formValues?: TDocumentFormValues;

    userTimezone?: string;

    templateType?: TemplateType;
    publicTitle?: string;
    publicDescription?: string;

    visibility?: DocumentVisibility;
    globalAccessAuth?: Array<TDocumentAccessAuthTypes>;
    globalActionAuth?: Array<TDocumentActionAuthTypes>;
    recipients?: Array<CreateEnvelopeRecipientOptions>;
    contents?: Array<CreateEnvelopeContentOptions>;
    folderId?: string;
    delegatedDocumentOwner?: string;
    signatureLevel?: TSignatureLevel;
  };
  attachments?: Array<{
    label: string;
    data: string;
    type?: TEnvelopeAttachmentType;
  }>;

  meta?: Partial<Omit<DocumentMeta, "id">>;
  requestMetadata: ApiRequestMetadata;
};

export const createEnvelope = async ({
  userId,
  teamId,
  normalizePdf,
  data,
  attachments,
  meta,
  requestMetadata,
}: CreateEnvelopeOptions) => {
  // Refuse to create on behalf of a disabled account. Guards every route that
  // funnels through here (document.create, envelope.use) and the seed/job paths.
  await assertUserNotDisabledById({ userId });

  const {
    type,
    title,
    externalId,
    formValues,
    userTimezone,
    folderId,
    templateType,
    globalAccessAuth,
    globalActionAuth,
    publicTitle,
    publicDescription,
    visibility: visibilityOverride,
    delegatedDocumentOwner,
    signatureLevel: requestedSignatureLevel,
  } = data;

  const signatureLevel = resolveSignatureLevel({
    requested: requestedSignatureLevel,
    strict: true,
  });

  const team = await db.query.teams.findFirst({
    where: and(eq(teams.id, teamId), isTeamMemberCondition(userId)),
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

  // Verify that the folder exists and is associated with the team.
  if (folderId) {
    const folder = await db.query.folders.findFirst({
      where: and(
        eq(folders.id, folderId),
        eq(
          folders.type,
          data.type === EnvelopeType.TEMPLATE ? FolderType.TEMPLATE : FolderType.DOCUMENT,
        ),
        inArray(
          folders.teamId,
          db
            .select({ id: teams.id })
            .from(teams)
            .where(and(eq(teams.id, teamId), isTeamMemberCondition(userId))),
        ),
      ),
    });

    if (!folder) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Folder not found",
      });
    }
  }

  const settings = await getTeamSettings({
    userId,
    teamId,
  });

  let envelopeItems = data.envelopeItems;

  // Todo: Envelopes - Remove
  if (normalizePdf) {
    envelopeItems = await Promise.all(
      data.envelopeItems.map(async (item) => {
        const documentData = await db.query.documentDatas.findFirst({
          where: eq(documentDatas.id, item.documentDataId),
        });

        if (!documentData) {
          throw new AppError(AppErrorCode.NOT_FOUND, {
            message: "Document data not found",
          });
        }

        const buffer = await getFileServerSide(documentData);

        const { pdf: normalizedPdf } = await makeNormalizedPdf(toBuffer(buffer), {
          flattenForm: type !== EnvelopeType.TEMPLATE,
        });

        const titleToUse = item.title || title;

        const { documentData: newDocumentData } = await putPdfFileServerSide({
          name: titleToUse,
          type: "application/pdf",
          arrayBuffer: async () => normalizedPdf,
        });

        return {
          title: titleToUse.endsWith(".pdf") ? titleToUse.slice(0, -4) : titleToUse,
          documentDataId: newDocumentData.id,
          order: item.order,
        };
      }),
    );
  }

  const authOptions = createDocumentAuthOptions({
    globalAccessAuth: globalAccessAuth || [],
    globalActionAuth: globalActionAuth || [],
  });

  for (const recipient of data.recipients ?? []) {
    assertCompatibleRecipientRole({ signatureLevel, role: recipient.role });
  }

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

  // Validate any field groups up front. Recipients don't have IDs yet so their index
  // is used as a stand-in, which is sufficient to enforce that groups don't span recipients.
  const groupedFieldsToValidate = recipientsToCreate.flatMap((recipient, recipientIndex) =>
    (recipient.fields ?? []).map((field) => {
      assertFieldGroupAllowedForType(field.type, field.groupId);

      return {
        type: field.type,
        recipientId: recipientIndex,
        groupId: field.groupId,
        fieldMeta: field.fieldMeta,
      };
    }),
  );

  assertFieldGroupsValid(groupedFieldsToValidate);

  const visibility = visibilityOverride || settings.documentVisibility;

  const contents = (data.contents ?? []).map((content) => ({
    ...content,
    contentMeta: ZEnvelopeContentMetaSchema.parse(content.contentMeta),
  }));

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
        message: "Delegated document owner must be a member of the team",
      });
    }

    const isTeamMember = await db.query.teams.findFirst({
      where: and(eq(teams.id, teamId), isTeamMemberCondition(delegatedOwner.id)),
    });

    if (!isTeamMember) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Delegated document owner must be a member of the team",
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
    const [createdEnvelopeRow] = await tx
      .insert(envelopes)
      .values({
        id: prefixedId("envelope"),
        type,
        title,
        signatureLevel,
        qrToken: prefixedId("qr"),
        externalId,
        userId: envelopeOwnerId,
        teamId,
        authOptions,
        visibility,
        folderId,
        formValues,
        source: type === EnvelopeType.DOCUMENT ? DocumentSource.DOCUMENT : DocumentSource.TEMPLATE,
        documentMetaId: documentMeta.id,

        // Template specific fields.
        templateType: type === EnvelopeType.TEMPLATE ? templateType : undefined,
        publicTitle: type === EnvelopeType.TEMPLATE ? publicTitle : undefined,
        publicDescription: type === EnvelopeType.TEMPLATE ? publicDescription : undefined,
      })
      .returning();

    const createdEnvelopeItems =
      envelopeItems.length > 0
        ? await tx
            .insert(envelopeItemsTable)
            .values(
              envelopeItems.map((item, i) => ({
                id: prefixedId("envelope_item"),
                envelopeId: createdEnvelopeRow.id,
                title: item.title || title,
                order: item.order !== undefined ? item.order : i + 1,
                documentDataId: item.documentDataId,
              })),
            )
            .returning()
        : [];

    if (attachments && attachments.length > 0) {
      await tx.insert(envelopeAttachments).values(
        attachments.map((attachment) => ({
          envelopeId: createdEnvelopeRow.id,
          label: attachment.label,
          data: attachment.data,
          type: attachment.type ?? "link",
        })),
      );
    }

    const envelope = {
      ...createdEnvelopeRow,
      envelopeItems: createdEnvelopeItems,
    };

    const firstEnvelopeItem = envelope.envelopeItems[0];

    await Promise.all(
      recipientsToCreate.map(async (recipient) => {
        const recipientAuthOptions = createRecipientAuthOptions({
          accessAuth: recipient.accessAuth ?? [],
          actionAuth: recipient.actionAuth ?? [],
        });

        const recipientFieldsToCreate = (recipient.fields || []).map((field) => {
          let envelopeItemId = firstEnvelopeItem.id;

          if (field.documentDataId) {
            const foundEnvelopeItem = envelope.envelopeItems.find(
              (item) => item.documentDataId === field.documentDataId,
            );

            if (!foundEnvelopeItem) {
              throw new AppError(AppErrorCode.NOT_FOUND, {
                message: "Document data not found",
              });
            }

            envelopeItemId = foundEnvelopeItem.id;
          }

          return {
            envelopeId: envelope.id,
            envelopeItemId,
            type: field.type,
            page: field.page,
            positionX: String(field.positionX),
            positionY: String(field.positionY),
            width: String(field.width),
            height: String(field.height),
            customText: "",
            inserted: false,
            fieldMeta: field.fieldMeta || undefined,
            groupId: field.groupId ?? null,
            externalId: field.externalId ?? null,
          };
        });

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

    // Built up front so the generated IDs can be reused for the audit logs
    // without reading the rows back.
    const contentsToCreate = contents.map((content) => {
      const envelopeItem = envelope.envelopeItems.find(
        (item) => item.documentDataId === content.documentDataId,
      );

      if (!envelopeItem) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Document data not found",
        });
      }

      return {
        id: generateDatabaseId("envelope_content"),
        envelopeId: envelope.id,
        envelopeItemId: envelopeItem.id,
        contentMeta: content.contentMeta,
        dataContentId: content.dataContentId,
      };
    });

    if (contentsToCreate.length > 0) {
      await tx.insert(envelopeContents).values(contentsToCreate);
    }

    // Create fields from PDF placeholders (extracted at upload time).
    const itemsWithPlaceholders = envelopeItems.filter(
      (item) => item.placeholders && item.placeholders.length > 0,
    );

    if (itemsWithPlaceholders.length > 0) {
      // Collect all unique recipient placeholder references (e.g. "r1", "r2").
      const allPlaceholders = itemsWithPlaceholders.flatMap((item) => item.placeholders ?? []);
      const uniqueRecipientRefs = new Map<number, string>();

      for (const p of allPlaceholders) {
        const match = p.recipient.match(/^r(\d+)$/i);

        if (match) {
          const index = Number(match[1]);

          if (!uniqueRecipientRefs.has(index)) {
            uniqueRecipientRefs.set(index, `Recipient ${index}`);
          }
        }
      }

      // Fetch existing recipients (may have been created above from data.recipients or defaults).
      let availableRecipients = await tx.query.recipients.findMany({
        where: eq(recipients.envelopeId, envelope.id),
        columns: { id: true, email: true },
      });

      const shouldCreatePlaceholderRecipients =
        (!data.recipients || data.recipients.length === 0) && uniqueRecipientRefs.size > 0;

      // If recipients were not provided, create placeholder recipients even when defaults exist.
      if (shouldCreatePlaceholderRecipients) {
        const existingRecipientEmails = new Set(
          availableRecipients.map((recipient) => recipient.email.toLowerCase()),
        );

        const placeholderRecipients = Array.from(
          uniqueRecipientRefs.entries(),
          ([recipientIndex, name]) => ({
            envelopeId: envelope.id,
            email: `recipient.${recipientIndex}@example.com`,
            name,
            role: RecipientRole.SIGNER,
            signingOrder: recipientIndex,
            token: nanoid(),
            sendStatus: SendStatus.NOT_SENT,
            signingStatus: SigningStatus.NOT_SIGNED,
          }),
        ).filter((recipient) => !existingRecipientEmails.has(recipient.email.toLowerCase()));

        if (placeholderRecipients.length > 0) {
          await tx.insert(recipients).values(placeholderRecipients);

          availableRecipients = await tx.query.recipients.findMany({
            where: eq(recipients.envelopeId, envelope.id),
            columns: { id: true, email: true },
          });
        }
      }

      for (const item of itemsWithPlaceholders) {
        const envelopeItem = envelope.envelopeItems.find(
          (ei) => ei.documentDataId === item.documentDataId,
        );

        if (!envelopeItem) {
          continue;
        }

        const fieldsToCreate = convertPlaceholdersToFieldInputs(
          item.placeholders ?? [],
          (recipientPlaceholder, placeholder) =>
            findRecipientByPlaceholder(
              recipientPlaceholder,
              placeholder,
              data.recipients && data.recipients.length > 0
                ? data.recipients.map((r) => {
                    const found = availableRecipients.find(
                      (cr) => cr.email === r.email.toLowerCase(),
                    );

                    if (!found) {
                      throw new AppError(AppErrorCode.NOT_FOUND, {
                        message: `Recipient not found for email: ${r.email}`,
                      });
                    }

                    return found;
                  })
                : undefined,
              availableRecipients,
            ),
          envelopeItem.id,
        );

        if (fieldsToCreate.length > 0) {
          await tx.insert(fields).values(
            fieldsToCreate.map((field) => ({
              envelopeId: envelope.id,
              envelopeItemId: envelopeItem.id,
              recipientId: field.recipientId,
              type: field.type,
              page: field.page,
              positionX: String(field.positionX),
              positionY: String(field.positionY),
              width: String(field.width),
              height: String(field.height),
              customText: "",
              inserted: false,
              fieldMeta: field.fieldMeta || undefined,
            })),
          );
        }
      }
    }

    const createdEnvelope = await tx.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      with: {
        documentMeta: true,
        recipients: true,
        fields: true,
        folder: true,
        envelopeAttachments: true,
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

      const contentAuditLogs: Array<CreateDocumentAuditLogDataResponse> = contentsToCreate.map(
        (content) =>
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_CREATED,
            envelopeId: envelope.id,
            metadata: requestMetadata,
            data: {
              contentId: content.id,
              contentType: content.contentMeta.type,
              envelopeItemId: content.envelopeItemId,
              contentMeta: content.contentMeta,
              dataContentId: content.dataContentId,
            },
          }),
      );

      const itemAuditLogs = [...fieldAuditLogs, ...contentAuditLogs];

      if (itemAuditLogs.length > 0) {
        await tx.insert(documentAuditLogs).values(itemAuditLogs);
      }
    }

    return createdEnvelope;
  });

  // Trigger webhook outside the transaction to avoid holding the connection
  // open during network I/O.
  if (type === EnvelopeType.DOCUMENT) {
    await triggerWebhook({
      event: WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED,
      data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(createdEnvelope)),
      userId,
      teamId,
    });
  } else if (type === EnvelopeType.TEMPLATE) {
    await triggerWebhook({
      event: WEBHOOK_EVENT_TYPE.TEMPLATE_CREATED,
      data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(createdEnvelope)),
      userId,
      teamId,
    });
  }

  return createdEnvelope;
};
