import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes } from "../../../db/schema/index";
import { deleteDraftDocument } from "../../tools/esignature/documents/delete-draft-document.server";
import { sendDeleteEmail } from "../../tools/esignature/documents/send-delete-email.server";

export type AdminDeleteDocumentOptions = {
  envelopeId: string;
  reason: string;
};

/**
 * Deletes a draft and tells its sender why. Admins cannot delete a sent document either.
 */
export const adminDeleteDocument = async ({ envelopeId, reason }: AdminDeleteDocumentOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    columns: {
      title: true,
    },
    with: {
      user: {
        columns: {
          email: true,
          name: true,
        },
      },
      documentMeta: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  await deleteDraftDocument(envelopeId);

  // The document is already gone, so a failed email must not look like a failed delete.
  await sendDeleteEmail({ envelope, reason }).catch((error: unknown) => {
    logger.error(error);
  });
};
