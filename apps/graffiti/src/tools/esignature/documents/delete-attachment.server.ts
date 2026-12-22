import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeAttachments } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";

export type DeleteAttachmentOptions = {
  id: string;
  userId: number;
  teamId: number;
};

export const deleteAttachment = async ({ id, userId, teamId }: DeleteAttachmentOptions) => {
  const attachment = await db.query.envelopeAttachments.findFirst({
    where: eq(envelopeAttachments.id, id),
  });

  if (!attachment) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Attachment not found",
    });
  }

  const { envelopeWhere } = await getEnvelopeWhere({
    id: { type: "envelopeId", id: attachment.envelopeId },
    userId,
    teamId,
    type: null,
    permission: "esignature.send",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Attachment not found",
    });
  }

  await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelope.id);

    await tx.delete(envelopeAttachments).where(eq(envelopeAttachments.id, id));
  });
};
