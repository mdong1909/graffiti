import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { EnvelopeContentType } from "@graffiti/shared/types/envelope-content-meta.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopeContents, envelopes } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "../documents/get-envelope-by-id.server";
import { assertEnvelopeIsDraft, lockDraftEnvelope } from "../documents/lock-draft-envelope.server";
import { createDataContentImage } from "./create-data-content-image.server";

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
    permission: "esignature.send",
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
  assertEnvelopeIsDraft(content.envelope);

  if (content.contentMeta.type !== EnvelopeContentType.IMAGE) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `A ${content.contentMeta.type} content cannot hold an image`,
    });
  }

  const dataContent = await createDataContentImage({ file });

  const updatedContent = await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, content.envelope.id);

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
