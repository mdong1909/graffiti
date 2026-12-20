import { db } from '@graffiti/db';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { UNSAFE_deleteEnvelopeItem } from '@graffiti/lib/server-only/envelope-item/delete-envelope-item';
import { getEnvelopeWhere } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import { getEnvelopeItemPermissions } from '@graffiti/lib/utils/envelope';

import { ZGenericSuccessResponse } from '../schema';
import { authenticatedProcedure } from '../trpc';
import { ZDeleteEnvelopeItemRequestSchema, ZDeleteEnvelopeItemResponseSchema } from './delete-envelope-item.types';

export const deleteEnvelopeItemRoute = authenticatedProcedure
  .input(ZDeleteEnvelopeItemRequestSchema)
  .output(ZDeleteEnvelopeItemResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { user, teamId, metadata } = ctx;
    const { envelopeId, envelopeItemId } = input;

    ctx.logger.info({
      input: {
        envelopeId,
        envelopeItemId,
      },
    });

    const { envelopeWhere } = await getEnvelopeWhere({
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
      type: null,
      userId: user.id,
      teamId,
    });

    const envelope = await db.query.envelopes.findFirst({
      where: envelopeWhere,
      with: {
        recipients: true,
      },
    });

    if (!envelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Envelope not found',
      });
    }

    const { canFileBeChanged } = getEnvelopeItemPermissions(envelope, envelope.recipients);

    if (!canFileBeChanged) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Envelope item is not editable',
      });
    }

    await UNSAFE_deleteEnvelopeItem({
      envelopeId,
      envelopeItemId,
      user,
      apiRequestMetadata: metadata,
    });

    return ZGenericSuccessResponse;
  });
