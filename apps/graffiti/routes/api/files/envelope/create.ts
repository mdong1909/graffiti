import { ZCreateEnvelopePayloadSchema } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { createEnvelopeFromUpload } from "~/tools/esignature/documents/create-envelope-from-upload.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import {
  parseEnvelopeUploadForm,
  parseEnvelopeUploadPayload,
} from "~/tools/esignature/files/upload-form.server";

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
