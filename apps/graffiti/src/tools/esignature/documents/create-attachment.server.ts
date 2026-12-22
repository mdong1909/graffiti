import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";

import { db } from "../../../../db/client";
import { envelopeAttachments } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";

export type CreateAttachmentOptions = {
  envelopeId: string;
  teamId: number;
  userId: number;
  data: {
    label: string;
    data: string;
  };
};

export const createAttachment = async ({
  envelopeId,
  teamId,
  userId,
  data,
}: CreateAttachmentOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: { type: "envelopeId", id: envelopeId },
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
      message: "Envelope not found",
    });
  }

  if (envelope.status === DocumentStatus.COMPLETED || envelope.status === DocumentStatus.REJECTED) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Attachments can not be modified after the document has been completed or rejected",
    });
  }

  const [attachment] = await db
    .insert(envelopeAttachments)
    .values({
      envelopeId,
      type: "link",
      ...data,
    })
    .returning();

  return attachment;
};
