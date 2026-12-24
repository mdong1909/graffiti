import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { nanoid, prefixedId } from "@graffiti/shared/id.ts";
import { DocumentSource, EnvelopeType, FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { resolveSignatureLevel } from "@graffiti/shared/signature-level/resolve-signature-level.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZSignatureLevelSchema } from "@graffiti/shared/types/signature-level.ts";
import type { CreateDocumentAuditLogDataResponse } from "@graffiti/shared/utils/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { buildEnvelopeContentCopyData } from "@graffiti/shared/utils/envelope-content.ts";
import { and, asc, desc, eq } from "drizzle-orm";
import { omit } from "remeda";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import {
  documentAuditLogs,
  documentDatas,
  documentMetas,
  envelopeContents,
  envelopeItems,
  envelopes,
  fields,
  fileVersions,
  recipients,
} from "../../../../db/schema/index";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import { assertUserNotDisabledById } from "../../../server/user/assert-user-not-disabled";
import { linkRecipientsToAccounts } from "../signing/link-recipients.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { linkFiles } from "./link-files.server";
import { lockEnvelope } from "./lock-envelope.server";

type DuplicateEnvelopeOptions = {
  envelopeId: string;
  userId: number;
  teamId: number;
  requestMetadata: ApiRequestMetadata;
  includeRecipients: boolean;
  includeFields: boolean;
  includeContents: boolean;
};

/** Starts a new draft from a document, whatever its status. The draft gets files of its own, holding the same PDFs. */
export const duplicateEnvelope = async ({
  envelopeId,
  userId,
  teamId,
  requestMetadata,
  includeRecipients,
  includeFields,
  includeContents,
}: DuplicateEnvelopeOptions) => {
  const { envelopeWhere, team } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    type: EnvelopeType.DOCUMENT,
    userId,
    teamId,
    permission: "esignature.send",
  });

  const found = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    columns: {
      id: true,
    },
  });

  if (!found) {
    throw notFound();
  }

  const duplicatedId = await db.transaction(async (tx) => {
    // Deleting a draft takes the same lock, so its PDFs are still stored once the copy points at them.
    await lockEnvelope(tx, found.id);

    const source = await findSource(tx, found.id);

    const [documentMeta] = await tx
      .insert(documentMetas)
      .values(omit(source.documentMeta, ["id"]))
      .returning({
        id: documentMetas.id,
      });

    const [envelope] = await tx
      .insert(envelopes)
      .values({
        id: prefixedId("envelope"),
        type: EnvelopeType.DOCUMENT,
        source: DocumentSource.DOCUMENT,
        title: `${source.title} (copy)`,
        // Not strict, because the instance's mode may have changed since the document was created.
        signatureLevel: resolveSignatureLevel({
          requested: ZSignatureLevelSchema.parse(source.signatureLevel),
          strict: false,
        }),
        qrToken: prefixedId("qr"),
        authOptions: source.authOptions,
        formValues: source.formValues,
        documentMetaId: documentMeta.id,
        userId,
        teamId,
      })
      .returning();

    // After the insert, for the same reason as in `createEnvelope`.
    await assertUserNotDisabledById({ userId, client: tx });

    const auditLogs: Array<CreateDocumentAuditLogDataResponse> = [
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CREATED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          title: envelope.title,
          source: {
            type: DocumentSource.DOCUMENT,
          },
        },
      }),
    ];

    const itemIds = await copyItems(tx, {
      items: source.envelopeItems,
      envelopeId: envelope.id,
      userId,
      teamId,
    });

    for (const recipient of includeRecipients ? source.recipients : []) {
      const [createdRecipient] = await tx
        .insert(recipients)
        .values({
          envelopeId: envelope.id,
          email: recipient.email.toLowerCase(),
          name: recipient.name,
          role: recipient.role,
          signingOrder: recipient.signingOrder,
          authOptions: recipient.authOptions,
          token: nanoid(),
        })
        .returning();

      if (!includeFields || recipient.fields.length === 0) {
        continue;
      }

      const createdFields = await tx
        .insert(fields)
        .values(
          recipient.fields.map((field) => ({
            envelopeId: envelope.id,
            envelopeItemId: itemIds[field.envelopeItemId],
            recipientId: createdRecipient.id,
            type: field.type,
            page: field.page,
            positionX: field.positionX,
            positionY: field.positionY,
            width: field.width,
            height: field.height,
            customText: "",
            inserted: false,
            fieldMeta: field.fieldMeta,
            groupId: field.groupId,
            externalId: field.externalId,
          })),
        )
        .returning();

      auditLogs.push(
        ...createdFields.map((field) =>
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_CREATED,
            envelopeId: envelope.id,
            metadata: requestMetadata,
            data: {
              fieldId: field.id,
              fieldRecipientEmail: createdRecipient.email,
              fieldRecipientId: createdRecipient.id,
              fieldType: field.type,
            },
          }),
        ),
      );
    }

    await linkRecipientsToAccounts(tx, eq(recipients.envelopeId, envelope.id));

    const contents = includeContents
      ? buildEnvelopeContentCopyData({
          contents: source.contents,
          envelopeId: envelope.id,
          envelopeItemIdMap: itemIds,
        })
      : [];

    if (contents.length > 0) {
      await tx.insert(envelopeContents).values(contents);
    }

    auditLogs.push(
      ...contents.map((content) =>
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_CREATED,
          envelopeId: envelope.id,
          metadata: requestMetadata,
          data: {
            contentId: content.id,
            contentType: content.contentMeta.type,
            envelopeItemId: content.envelopeItemId,
            contentMeta: content.contentMeta,
            dataContentId: content.dataContentId ?? null,
          },
        }),
      ),
    );

    await tx.insert(documentAuditLogs).values(auditLogs);

    return envelope.id;
  });

  await recordTeamUsage({
    teamId: team.id,
    type: "document",
    count: 1,
  });

  return duplicatedId;
};

const findSource = async (tx: Tx, envelopeId: string) => {
  const source = await tx.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
      contents: true,
      envelopeItems: {
        orderBy: asc(envelopeItems.order),
        with: {
          documentData: true,
        },
      },
      recipients: {
        orderBy: asc(recipients.id),
        with: {
          fields: true,
        },
      },
    },
  });

  if (!source) {
    throw notFound();
  }

  return source;
};

type CopyItemsOptions = {
  items: Awaited<ReturnType<typeof findSource>>["envelopeItems"];
  envelopeId: string;
  userId: number;
  teamId: number;
};

/** Copies the PDFs as they were before anyone signed, and gives each new item's id by the id of the one it copies. */
const copyItems = async (tx: Tx, { items, envelopeId, userId, teamId }: CopyItemsOptions) => {
  const itemIds: Record<string, string> = {};

  for (const item of items) {
    const [upload] = await tx
      .select({
        storageKey: fileVersions.storageKey,
      })
      .from(fileVersions)
      .where(
        and(eq(fileVersions.fileId, item.fileId), eq(fileVersions.kind, FileVersionKind.UPLOADED)),
      )
      .orderBy(desc(fileVersions.createdAt))
      .limit(1);

    const [fileId] = await linkFiles(tx, {
      teamId,
      uploadedById: userId,
      itemFiles: [
        {
          name: `${item.title} (copy)`,
          storageKey: upload.storageKey,
        },
      ],
    });

    const { initialData } = item.documentData;

    const [documentData] = await tx
      .insert(documentDatas)
      .values({
        data: initialData,
        initialData,
      })
      .returning({
        id: documentDatas.id,
      });

    const [created] = await tx
      .insert(envelopeItems)
      .values({
        id: prefixedId("envelope_item"),
        title: item.title,
        order: item.order,
        envelopeId,
        documentDataId: documentData.id,
        fileId,
      })
      .returning({
        id: envelopeItems.id,
      });

    itemIds[item.id] = created.id;
  }

  return itemIds;
};

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Document not found",
  });
