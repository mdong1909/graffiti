import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { nanoid, prefixedId } from "@graffiti/shared/id.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { resolveSignatureLevel } from "@graffiti/shared/signature-level/resolve-signature-level.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZSignatureLevelSchema } from "@graffiti/shared/types/signature-level.ts";
import type { CreateDocumentAuditLogDataResponse } from "@graffiti/shared/utils/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, asc, desc, eq } from "drizzle-orm";
import { omit } from "remeda";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import {
  documentAuditLogs,
  documentDatas,
  documentMetas,
  envelopeItems,
  envelopes,
  fields,
  fileVersions,
  recipients,
} from "../../../../db/schema/index";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import { assertUserNotDisabledById } from "../../../server/user/assert-user-not-disabled";
import { startCategorizingEnvelope } from "../../files/start-categorizing.server";
import { linkRecipientsToAccounts } from "../signing/link-recipients.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { linkFile } from "./link-file.server";
import { lockEnvelope } from "./lock-envelope.server";

type DuplicateEnvelopeOptions = {
  envelopeId: string;
  userId: number;
  estateId: number;
  requestMetadata: ApiRequestMetadata;
  includeRecipients: boolean;
  includeFields: boolean;
};

/** Starts a new draft from a document, whatever its status. The draft gets a file of its own, holding the same PDF. */
export const duplicateEnvelope = async ({
  envelopeId,
  userId,
  estateId,
  requestMetadata,
  includeRecipients,
  includeFields,
}: DuplicateEnvelopeOptions) => {
  const { envelopeWhere, team } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    userId,
    estateId,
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
        estateId,
      })
      .returning();

    // After the insert, for the same reason as in `createEnvelope`.
    await assertUserNotDisabledById({ userId, client: tx });

    const { envelopeItemId, sha256 } = await copyItem(tx, {
      item: source.envelopeItems[0],
      envelopeId: envelope.id,
      userId,
      estateId,
    });

    const auditLogs: Array<CreateDocumentAuditLogDataResponse> = [
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CREATED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          title: envelope.title,
          sha256,
        },
      }),
    ];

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
            envelopeItemId,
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

    await tx.insert(documentAuditLogs).values(auditLogs);

    return envelope.id;
  });

  await startCategorizingEnvelope(duplicatedId);

  await recordTeamUsage({
    estateId: team.id,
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
      envelopeItems: {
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

type CopyItemOptions = {
  item: Awaited<ReturnType<typeof findSource>>["envelopeItems"][number];
  envelopeId: string;
  userId: number;
  estateId: number;
};

/** Copies the PDF as it was before anyone signed, and gives the new item's id and the hash of its upload. */
const copyItem = async (tx: Tx, { item, envelopeId, userId, estateId }: CopyItemOptions) => {
  const [upload] = await tx
    .select({
      storageKey: fileVersions.storageKey,
      previewKey: fileVersions.previewKey,
      sampleKey: fileVersions.sampleKey,
      text: fileVersions.text,
    })
    .from(fileVersions)
    .where(
      and(eq(fileVersions.fileId, item.fileId), eq(fileVersions.kind, FileVersionKind.UPLOADED)),
    )
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  const fileId = await linkFile(tx, {
    estateId,
    uploadedById: userId,
    file: {
      name: `${item.title} (copy)`,
      ...upload,
    },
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

  const id = prefixedId("envelope_item");

  await tx.insert(envelopeItems).values({
    id,
    title: item.title,
    envelopeId,
    documentDataId: documentData.id,
    fileId,
  });

  return {
    envelopeItemId: id,
    sha256: hashBytes(await getFileServerSide({ data: upload.storageKey })),
  };
};

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Document not found",
  });
