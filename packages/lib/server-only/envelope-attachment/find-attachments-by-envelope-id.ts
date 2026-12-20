import { db } from '@graffiti/db';
import { envelopeAttachments } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { asc, eq } from 'drizzle-orm';

import { getEnvelopeWhere } from '../envelope/get-envelope-by-id';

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
    id: { type: 'envelopeId', id: envelopeId },
    userId,
    teamId,
    type: null,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope not found',
    });
  }

  return await db.query.envelopeAttachments.findMany({
    where: eq(envelopeAttachments.envelopeId, envelopeId),
    orderBy: asc(envelopeAttachments.createdAt),
  });
};
