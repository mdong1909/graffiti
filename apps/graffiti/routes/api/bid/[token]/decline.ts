import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { bidTokenRateLimit } from "~/server/rate-limit/rate-limits";
import { declineToBid } from "~/tools/tenders/bids.server";

/** Says that the vendor with this link won't bid. */
export const POST = defineHandler(rateLimitMiddleware(bidTokenRateLimit), async (c) => {
  try {
    await declineToBid(c.req.param("token") ?? "");
  } catch (error) {
    if (error instanceof AppError) {
      return c.json({ error: error.message }, error.code === "NOT_FOUND" ? 404 : 403);
    }

    throw error;
  }

  return c.json({ ok: true });
});
