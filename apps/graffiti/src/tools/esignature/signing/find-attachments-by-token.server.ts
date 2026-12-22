import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeAttachments, envelopes, recipients } from "../../../../db/schema/index";

export type FindAttachmentsByTokenOptions = {
  envelopeId: string;
  token: string;
};

export const findAttachmentsByToken = async ({
  envelopeId,
  token,
}: FindAttachmentsByTokenOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.id, envelopeId),
      inArray(
        envelopes.id,
        db
          .select({ envelopeId: recipients.envelopeId })
          .from(recipients)
          .where(eq(recipients.token, token)),
      ),
    ),
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  return await db.query.envelopeAttachments.findMany({
    where: eq(envelopeAttachments.envelopeId, envelopeId),
    orderBy: asc(envelopeAttachments.createdAt),
  });
};
