import { createOrGetShareLink } from '@graffiti/lib/server-only/share/create-or-get-share-link';

import { procedure } from '../trpc';
import { ZShareDocumentRequestSchema, ZShareDocumentResponseSchema } from './share-document.types';

// Note: This is an unauthenticated route.
export const shareDocumentRoute = procedure
  .input(ZShareDocumentRequestSchema)
  .output(ZShareDocumentResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { envelopeId, token } = input;

    ctx.logger.info({
      input: {
        envelopeId,
      },
    });

    if (token) {
      return await createOrGetShareLink({ envelopeId, token });
    }

    if (!ctx.user?.id) {
      throw new Error('You must either provide a token or be logged in to create a sharing link.');
    }

    return await createOrGetShareLink({ envelopeId, userId: ctx.user.id });
  });
