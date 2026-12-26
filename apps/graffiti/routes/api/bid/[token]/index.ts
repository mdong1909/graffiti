import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { findUenProblem, normalizeUen } from "@graffiti/shared/vendors/uen.ts";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { submitBidRateLimit } from "~/server/rate-limit/rate-limits";
import { findBidPage, submitBid } from "~/tools/tenders/bids.server";

const PDF_MAGIC = "%PDF-";

// What a multipart body holds besides the file.
const FORM_OVERHEAD_BYTES = megabytesToBytes(1);

/** Sends a vendor's bid, one PDF in `file` with their UEN in `uen`, in place of any earlier one. The token in the link is all they need. */
export const POST = defineHandler(rateLimitMiddleware(submitBidRateLimit), async (c) => {
  const token = c.req.param("token") ?? "";

  // Before the body is read. `submitBid` asks again, once it has all arrived.
  if (!(await findBidPage(token))) {
    return c.json({ error: "This link no longer works. Use the one in your latest email." }, 404);
  }

  const maxBytes = megabytesToBytes(getDocumentUploadSizeLimit());
  const tooLarge = `Files can be up to ${getDocumentUploadSizeLimit()} MB`;

  if (Number(c.req.header("content-length") ?? 0) > maxBytes + FORM_OVERHEAD_BYTES) {
    return c.json({ error: tooLarge }, 413);
  }

  const body = await c.req.parseBody().catch(() => null);
  const file = body?.file;

  if (!(file instanceof File)) {
    return c.json({ error: 'Expected a "file" field' }, 400);
  }

  if (file.size > maxBytes) {
    return c.json({ error: tooLarge }, 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (new TextDecoder().decode(bytes.subarray(0, PDF_MAGIC.length)) !== PDF_MAGIC) {
    return c.json({ error: "Only PDFs can be sent" }, 415);
  }

  const uen = typeof body?.uen === "string" ? body.uen : "";
  const uenProblem = findUenProblem(uen);

  if (uenProblem) {
    return c.json({ error: uenProblem }, 400);
  }

  try {
    const { isReceiptSent } = await submitBid(token, {
      name: file.name,
      bytes,
      uen: normalizeUen(uen),
    });

    return c.json({ isReceiptSent });
  } catch (error) {
    // `sendFile` shows a refusal's `error`.
    if (error instanceof AppError) {
      return c.json({ error: error.message }, error.code === "NOT_FOUND" ? 404 : 403);
    }

    throw error;
  }
});
