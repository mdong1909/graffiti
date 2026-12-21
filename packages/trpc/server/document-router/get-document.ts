import { getDocumentWithDetailsById } from '@graffiti/lib/server-only/document/get-document-with-details-by-id';

import { authenticatedProcedure } from '../trpc';
import { ZGetDocumentRequestSchema, ZGetDocumentResponseSchema } from './get-document.types';

export const getDocumentRoute = authenticatedProcedure
  .input(ZGetDocumentRequestSchema)
  .output(ZGetDocumentResponseSchema)
  .query(async ({ input, ctx }) => {
    const { teamId, user } = ctx;
    const { envelopeId } = input;

    ctx.logger.info({
      input: {
        envelopeId,
      },
    });

    return await getDocumentWithDetailsById({
      userId: user.id,
      teamId,
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
    });
  });
