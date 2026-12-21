import { detectFieldsFromEnvelope } from '@graffiti/lib/server-only/ai/envelope/detect-fields';
import { aiRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { defineHandler } from 'void';

import { streamDetection } from '../../../src/server/ai/stream-detection';
import { rateLimitMiddleware } from '../../../src/server/rate-limit';
import { ZDetectFieldsRequestSchema } from '../../../src/shared/ai/detect-fields.types';

export const POST = defineHandler(rateLimitMiddleware(aiRateLimit), async (c) => {
  return await streamDetection({
    c,
    name: 'detect-fields',
    schema: ZDetectFieldsRequestSchema,
    detect: async ({ payload, userId, teamId, pageImages, runModel, onProgress }) => {
      return await detectFieldsFromEnvelope({
        context: payload.context,
        envelopeId: payload.envelopeId,
        userId,
        teamId,
        pageImages,
        runModel,
        onProgress,
      });
    },
    toCompleteEvent: (fields) => ({ type: 'complete', fields }),
    getResultCount: (fields) => fields.length,
  });
});
