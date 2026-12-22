import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { createEnvelopeItemsFromUpload } from "~/tools/esignature/documents/create-envelope-items-from-upload.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import { parseEnvelopeUploadForm } from "~/tools/esignature/files/upload-form.server";

/**
 * Adds PDFs to an envelope from a multipart upload: `teamId` and the PDFs as `files`. Answers `{ data }` with the new items, or `{ appError }`.
 */
export const POST = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  try {
    const { user, metadata } = requireRouteSession();
    const { teamId, files } = parseEnvelopeUploadForm(await c.req.formData());

    const items = await createEnvelopeItemsFromUpload({
      user,
      teamId,
      envelopeId: c.req.param("envelopeId") ?? "",
      files,
      metadata,
    });

    return c.json({
      data: items.map((item) => ({
        id: item.id,
        title: item.title,
        envelopeId: item.envelopeId,
        order: item.order,
        documentDataId: item.documentDataId,
      })),
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
