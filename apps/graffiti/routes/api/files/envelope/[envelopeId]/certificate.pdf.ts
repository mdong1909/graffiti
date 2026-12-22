import { defineHandler } from "void";

import { generateEnvelopeCertificatePdf } from "~/server/envelope/envelope-pdfs";
import { pdfDownloadResponse } from "~/server/envelope/pdf-download-response";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";

export const GET = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  return await pdfDownloadResponse(c, " - Certificate.pdf", generateEnvelopeCertificatePdf);
});
