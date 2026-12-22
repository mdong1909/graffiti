import { ZCreateEnvelopePayloadSchema } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { defineHandler } from "void";

import { appErrorResponse } from "~/server/envelope/app-error-response";
import { createEnvelopeFromUpload } from "~/server/envelope/create-envelope-from-upload";
import { requireRouteSession } from "~/server/envelope/route-session";
import { parseEnvelopeUploadForm, parseEnvelopeUploadPayload } from "~/server/envelope/upload-form";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";

/**
 * Creates a document from a multipart upload: `teamId`, the JSON `payload` and the PDFs as `files`. Answers
 * `{ id }`, or `{ appError }`.
 */
export const POST = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  try {
    const { user, metadata } = requireRouteSession();
    const form = await c.req.formData();
    const { teamId, files } = parseEnvelopeUploadForm(form);
    const payload = parseEnvelopeUploadPayload(form, ZCreateEnvelopePayloadSchema);

    const envelope = await createEnvelopeFromUpload({
      userId: user.id,
      teamId,
      payload,
      files,
      apiRequestMetadata: metadata,
    });

    return c.json({
      id: envelope.id,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
