import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { ZCreateEnvelopePayloadSchema } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { createEnvelopeFromUpload } from "~/tools/esignature/documents/create-envelope-from-upload.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import {
  parseEnvelopeUploadPayload,
  parseUploadFile,
  parseUploadTeamId,
  readUploadForm,
} from "~/tools/esignature/files/upload-form.server";
import { readUploadParts } from "~/tools/files/preview.server";

/**
 * Creates a document from a multipart upload: `estateId`, the JSON `payload` and the PDF as `file`. Answers
 * `{ id }`, or `{ appError }`.
 */
export const POST = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  try {
    const { user, metadata } = requireRouteSession();
    const form = await readUploadForm(c.req);
    const estateId = parseUploadTeamId(form);
    const file = parseUploadFile(
      form,
      megabytesToBytes(getDocumentUploadSizeLimit()),
      `File cannot be larger than ${getDocumentUploadSizeLimit()}MB`,
    );
    const payload = parseEnvelopeUploadPayload(form, ZCreateEnvelopePayloadSchema);

    const envelope = await createEnvelopeFromUpload({
      userId: user.id,
      estateId,
      payload,
      file,
      parts: readUploadParts((name) => form.get(name)),
      apiRequestMetadata: metadata,
    });

    return c.json({
      id: envelope.id,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
