import { defineHandler } from "void";

import { detectRecipientsFromEnvelope } from "~/server/ai/envelope/detect-recipients/index";
import { aiRateLimit } from "~/server/rate-limit/rate-limits";

import { streamDetection } from "../../../src/server/ai/stream-detection";
import { rateLimitMiddleware } from "../../../src/server/rate-limit";
import { ZDetectRecipientsRequestSchema } from "../../../src/shared/ai/detect-recipients.types";

export const POST = defineHandler(rateLimitMiddleware(aiRateLimit), async (c) => {
  return await streamDetection({
    c,
    name: "detect-recipients",
    schema: ZDetectRecipientsRequestSchema,
    detect: async ({ payload, userId, teamId, pageImages, runModel, onProgress }) => {
      return await detectRecipientsFromEnvelope({
        envelopeId: payload.envelopeId,
        userId,
        teamId,
        pageImages,
        runModel,
        onProgress,
      });
    },
    toCompleteEvent: (recipients) => ({ type: "complete", recipients }),
    getResultCount: (recipients) => recipients.length,
  });
});
