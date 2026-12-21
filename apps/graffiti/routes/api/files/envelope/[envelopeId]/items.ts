import { apiFateRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { defineHandler } from 'void';

import { appErrorResponse } from '~/server/envelope/app-error-response';
import { createEnvelopeItemsFromUpload } from '~/server/envelope/create-envelope-items-from-upload';
import { requireRouteSession } from '~/server/envelope/route-session';
import { parseEnvelopeUploadForm } from '~/server/envelope/upload-form';
import { rateLimitMiddleware } from '~/server/rate-limit';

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
      envelopeId: c.req.param('envelopeId') ?? '',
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
