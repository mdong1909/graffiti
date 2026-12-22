import { defineHandler } from "void";

import { aiRateLimit } from "~/server/rate-limit/rate-limits";
import { detectFieldsFromEnvelope } from "~/tools/esignature/ai/detect-fields.server";

import { rateLimitMiddleware } from "../../../src/server/rate-limit";
import { ZDetectFieldsRequestSchema } from "../../../src/tools/esignature/ai/detect-fields.types";
import { streamDetection } from "../../../src/tools/esignature/ai/stream-detection.server";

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
