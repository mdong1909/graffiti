import { defineHandler } from "void";
import { requireAuth } from "void/auth";

import { appErrorResponse } from "~/server/app-error-response";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { filePdfRateLimit } from "~/server/rate-limit/rate-limits";
import { bidResponse } from "~/tools/tenders/bid-response.server";
import { readBid } from "~/tools/tenders/bids.server";

/** One bid, for someone who may see the estate's tenders. There is none here until its tender has closed. */
export const GET = defineHandler(rateLimitMiddleware(filePdfRateLimit), async (c) => {
  const user = requireAuth(c);

  try {
    return bidResponse(c, await readBid(Number(user.id), c.req.param("id") ?? ""));
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
