import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { envelopes } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { deleteDocument } from '@graffiti/lib/server-only/document/delete-document';
import { eq } from 'drizzle-orm';

import { ZGenericSuccessResponse } from '../schema';
import { authenticatedProcedure } from '../trpc';
import { ZDeleteEnvelopeRequestSchema, ZDeleteEnvelopeResponseSchema } from './delete-envelope.types';

export const deleteEnvelopeRoute = authenticatedProcedure
  .input(ZDeleteEnvelopeRequestSchema)
  .output(ZDeleteEnvelopeResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { teamId } = ctx;
    const { envelopeId } = input;

    ctx.logger.info({
      input: {
        envelopeId,
      },
    });

    const unsafeEnvelope = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      columns: {
        type: true,
      },
    });

    if (!unsafeEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Envelope not found',
      });
    }

    if (unsafeEnvelope.type !== EnvelopeType.DOCUMENT) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Templates are not supported',
      });
    }

    await deleteDocument({
      userId: ctx.user.id,
      teamId,
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
      requestMetadata: ctx.metadata,
    });

    return ZGenericSuccessResponse;
  });
