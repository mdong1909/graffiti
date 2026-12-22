import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { db } from "../../../../db/client";
import { envelopeAttachments } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";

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

  return await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelope.id);

    const [attachment] = await tx
      .insert(envelopeAttachments)
      .values({
        envelopeId,
        type: "link",
        ...data,
      })
      .returning();

    return attachment;
  });
};
