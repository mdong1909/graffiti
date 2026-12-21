import { updateEnvelope } from '@graffiti/lib/server-only/envelope/update-envelope';

import { authenticatedProcedure } from '../trpc';
import { ZUpdateDocumentRequestSchema, ZUpdateDocumentResponseSchema } from './update-document.types';

/**
 * Public route.
 */
export const updateDocumentRoute = authenticatedProcedure
  .input(ZUpdateDocumentRequestSchema)
  .output(ZUpdateDocumentResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { teamId } = ctx;
    const { envelopeId, data, meta = {} } = input;

    ctx.logger.info({
      input: {
        envelopeId,
      },
    });

    const userId = ctx.user.id;

    const envelope = await updateEnvelope({
      userId,
      teamId,
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
      data,
      meta,
      requestMetadata: ctx.metadata,
    });

    return {
      ...envelope,
      envelopeId: envelope.id,
    };
  });
