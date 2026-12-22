import { defineHandler } from "void";

import { detectFieldsFromEnvelope } from "~/server/ai/envelope/detect-fields/index";
import { aiRateLimit } from "~/server/rate-limit/rate-limits";

import { streamDetection } from "../../../src/server/ai/stream-detection";
import { rateLimitMiddleware } from "../../../src/server/rate-limit";
import { ZDetectFieldsRequestSchema } from "../../../src/shared/ai/detect-fields.types";

export const POST = defineHandler(rateLimitMiddleware(aiRateLimit), async (c) => {
  return await streamDetection({
    c,
    name: "detect-fields",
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
    toCompleteEvent: (fields) => ({ type: "complete", fields }),
    getResultCount: (fields) => fields.length,
  });
});
