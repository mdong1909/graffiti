import { db } from "@graffiti/db";
import { EnvelopeType } from "@graffiti/db/enums";
import { documentAuditLogs, envelopeContents, envelopes } from "@graffiti/db/schema";
import { and, eq, inArray } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { DOCUMENT_AUDIT_LOG_TYPE } from "../../types/document-audit-logs";
import { EnvelopeContentType } from "../../types/envelope-content-meta";
import type { ApiRequestMetadata } from "../../universal/extract-request-metadata";
import { createDocumentAuditLogData } from "../../utils/document-audit-logs";
import type { EnvelopeIdOptions } from "../../utils/envelope";
import { createDataContentImage } from "../data-content/create-data-content-image";
import { getEnvelopeWhere } from "../envelope/get-envelope-by-id";
import { assertContentCanBeChanged } from "./assert-content-can-be-changed";

export type UploadEnvelopeContentImageOptions = {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  envelopeContentId: string;
  file: File;
  requestMetadata: ApiRequestMetadata;
};

export const uploadEnvelopeContentImage = async ({
  userId,
  teamId,
  id,
  envelopeContentId,
  file,
  requestMetadata,
}: UploadEnvelopeContentImageOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    type: null,
    userId,
    teamId,
  });

  const content = await db.query.envelopeContents.findFirst({
    where: and(
      eq(envelopeContents.id, envelopeContentId),
      inArray(
        envelopeContents.envelopeId,
        db.select({ id: envelopes.id }).from(envelopes).where(envelopeWhere),
      ),
    ),
    with: {
      envelope: {
        columns: {
          id: true,
          type: true,
          status: true,
        },
      },
    },
  });

  if (!content) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Content not found",
    });
  }

  // Checked again inside the transaction below, since the upload between the
  // two is slow enough for the envelope to have been sent in the meantime.
  await assertContentCanBeChanged(content.envelope);

  if (content.contentMeta.type !== EnvelopeContentType.IMAGE) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `A ${content.contentMeta.type} content cannot hold an image`,
    });
  }

  const dataContent = await createDataContentImage({ file });

  const updatedContent = await db.transaction(async (tx) => {
    await assertContentCanBeChanged(content.envelope, tx);

    const [updated] = await tx
      .update(envelopeContents)
      .set({
        dataContentId: dataContent.id,
      })
      .where(eq(envelopeContents.id, content.id))
      .returning();

    if (content.envelope.type === EnvelopeType.DOCUMENT) {
      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_UPDATED,
          envelopeId: content.envelope.id,
          metadata: requestMetadata,
          data: {
            contentId: content.id,
            contentType: content.contentMeta.type,
            envelopeItemId: content.envelopeItemId,
            changes: [
              {
                type: "PROPERTY",
                key: "dataContentId",
                from: content.dataContentId,
                to: dataContent.id,
              },
            ],
          },
        }),
      );
    }

    return updated;
  });

  return {
    content: updatedContent,
    dataContent,
  };
};
