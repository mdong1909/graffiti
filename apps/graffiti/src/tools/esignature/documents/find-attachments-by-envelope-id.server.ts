import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { asc, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeAttachments } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";

export type FindAttachmentsByEnvelopeIdOptions = {
  envelopeId: string;
  userId: number;
  teamId: number;
};

export const findAttachmentsByEnvelopeId = async ({
  envelopeId,
  userId,
  teamId,
}: FindAttachmentsByEnvelopeIdOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: { type: "envelopeId", id: envelopeId },
    userId,
    teamId,
    type: null,
    permission: "esignature.view",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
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
