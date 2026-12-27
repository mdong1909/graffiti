import type { BidSource } from "@graffiti/server/tenders/bid-storage.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  MAX_BID_BYTES,
  MAX_BID_MB,
  PDF_MAGIC,
  BID_PART_BYTES,
} from "@graffiti/shared/tenders/bid-limits.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { findUenProblem, normalizeUen } from "@graffiti/shared/vendors/uen.ts";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { submitBidRateLimit } from "~/server/rate-limit/rate-limits";
import { findBidPage, submitBid } from "~/tools/tenders/bids.server";

// What a multipart body holds besides the file.
const FORM_OVERHEAD_BYTES = megabytesToBytes(1);

/** Sends a vendor's bid, one PDF with its name and UEN in headers for streaming or in a form, in place of any earlier one. The token in the link is all they need. */
export const POST = defineHandler(rateLimitMiddleware(submitBidRateLimit), async (c) => {
  const token = c.req.param("token") ?? "";

  // Before the body is read. `submitBid` asks again, once it has all arrived.
  if (!(await findBidPage(token))) {
    return c.json({ error: "This link no longer works. Use the one in your latest email." }, 404);
  }

  const length = Number(c.req.header("content-length"));
  const tooLarge = `Files can be up to ${MAX_BID_MB} MB`;
  const encoded = c.req.header("X-Bid-Name");
  let name: string;
  let uen: string;
  let source: BidSource;
  if (encoded !== undefined) {
    if (length > MAX_BID_BYTES) {
      return c.json({ error: tooLarge }, 413);
    }
    const stream: ReadableStream<unknown> | null = c.req.raw.body;
    if (!stream || !Number.isSafeInteger(length) || length < PDF_MAGIC.length) {
      return c.json({ error: "Missing PDF or file size." }, 400);
    }
    try {
      name = decodeURIComponent(encoded);
    } catch {
      return c.json({ error: "Invalid file name." }, 400);
    }
    if (!name.trim() || /[/\\\r\n]/.test(name)) {
      return c.json({ error: "Invalid file name." }, 400);
    }
    uen = c.req.header("X-Bid-Uen") ?? "";
    source = { stream, size: length };
  } else {
    if (length > MAX_BID_BYTES + FORM_OVERHEAD_BYTES) {
      return c.json({ error: tooLarge }, 413);
    }
    const body = await c.req.parseBody().catch(() => null);
    const file = body?.file;
    if (!(file instanceof File)) {
      return c.json({ error: 'Expected a "file" field' }, 400);
    }
    if (file.size > MAX_BID_BYTES) {
      return c.json({ error: tooLarge }, 413);
    }
    if ((await file.slice(0, PDF_MAGIC.length).text()) !== PDF_MAGIC) {
      return c.json({ error: "Only PDFs can be sent" }, 415);
    }
    name = file.name;
    uen = typeof body?.uen === "string" ? body.uen : "";
    source =
      file.size > BID_PART_BYTES
        ? { stream: file.stream(), size: file.size }
        : { bytes: new Uint8Array(await file.arrayBuffer()) };
  }
  const uenProblem = findUenProblem(uen);

  if (uenProblem) {
    return c.json({ error: uenProblem }, 400);
  }

  try {
    const { isReceiptSent } = await submitBid(token, {
      name,
      ...source,
      uen: normalizeUen(uen),
    });

    return c.json({ isReceiptSent });
  } catch (error) {
    // `sendFile` shows a refusal's `error`.
    if (error instanceof AppError && error.code === AppErrorCode.INVALID_BODY) {
      return c.json({ error: error.message }, 400);
    }
    if (error instanceof AppError) {
      return c.json({ error: error.message }, error.code === "NOT_FOUND" ? 404 : 403);
    }

    throw error;
  }
});
