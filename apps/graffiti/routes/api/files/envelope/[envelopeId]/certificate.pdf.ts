import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { generateEnvelopeCertificatePdf } from "~/tools/esignature/files/envelope-pdfs.server";
import { pdfDownloadResponse } from "~/tools/esignature/files/pdf-download-response.server";

export const GET = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  return await pdfDownloadResponse(c, " - Certificate.pdf", generateEnvelopeCertificatePdf);
});
