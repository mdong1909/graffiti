import { apiFateRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { defineHandler } from 'void';

import { generateEnvelopeAuditLogPdf } from '~/server/envelope/envelope-pdfs';
import { pdfDownloadResponse } from '~/server/envelope/pdf-download-response';
import { rateLimitMiddleware } from '~/server/rate-limit';

export const GET = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  return await pdfDownloadResponse(c, ' - Audit Logs.pdf', generateEnvelopeAuditLogPdf);
});
