import { defineHandler } from "void";

import { aiRateLimit } from "~/server/rate-limit/rate-limits";
import { detectRecipientsFromEnvelope } from "~/tools/esignature/ai/detect-recipients.server";

import { rateLimitMiddleware } from "../../../src/server/rate-limit";
import { ZDetectRecipientsRequestSchema } from "../../../src/tools/esignature/ai/detect-recipients.types";
import { streamDetection } from "../../../src/tools/esignature/ai/stream-detection.server";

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
