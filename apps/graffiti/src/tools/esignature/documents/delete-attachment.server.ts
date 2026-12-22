import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeAttachments } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";

export type DeleteAttachmentOptions = {
  id: string;
  userId: number;
  teamId: number;
};

export const deleteAttachment = async ({ id, userId, teamId }: DeleteAttachmentOptions) => {
  const attachment = await db.query.envelopeAttachments.findFirst({
    where: eq(envelopeAttachments.id, id),
    with: {
      envelope: true,
    },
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
  });

  // Additional validation to check the user has visibility-aware access to the envelope.
  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Attachment not found",
    });
  }

  if (
    attachment.envelope.status === DocumentStatus.COMPLETED ||
    attachment.envelope.status === DocumentStatus.REJECTED
  ) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Attachments can not be modified after the document has been completed or rejected",
    });
  }

  await db.delete(envelopeAttachments).where(eq(envelopeAttachments.id, id));
};
