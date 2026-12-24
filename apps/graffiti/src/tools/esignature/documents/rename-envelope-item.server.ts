import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopeItems } from "../../../../db/schema/index";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";

type UnsafeRenameEnvelopeItemOptions = {
  envelopeId: string;
  envelopeItemId: string;
  title: string;
  user: {
    name: string | null;
    email: string;
  };
  apiRequestMetadata: ApiRequestMetadata;
};

/** Renames a draft's PDF. Unsafe: it checks no access. */
export const UNSAFE_renameEnvelopeItem = async ({
  envelopeId,
  envelopeItemId,
  title,
  user,
  apiRequestMetadata,
}: UnsafeRenameEnvelopeItemOptions) =>
  await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelopeId);

    const item = await tx.query.envelopeItems.findFirst({
      where: and(eq(envelopeItems.id, envelopeItemId), eq(envelopeItems.envelopeId, envelopeId)),
      columns: {
        title: true,
      },
    });

    if (!item) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Envelope item not found",
      });
    }

    if (item.title === title) {
      return;
    }

    await tx
      .update(envelopeItems)
      .set({
        title,
      })
      .where(eq(envelopeItems.id, envelopeItemId));

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_UPDATED,
        envelopeId,
        data: {
          envelopeItemId,
          changes: [
            {
              field: "title",
              from: item.title,
              to: title,
            },
          ],
        },
        user,
        requestMetadata: apiRequestMetadata.requestMetadata,
      }),
    );
  });
