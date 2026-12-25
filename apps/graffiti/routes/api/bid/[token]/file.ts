import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { bidTokenRateLimit } from "~/server/rate-limit/rate-limits";
import { bidResponse } from "~/tools/tenders/bid-response.server";
import { readOwnBid } from "~/tools/tenders/bids.server";

/** The bid sent with this link, for its vendor. */
export const GET = defineHandler(rateLimitMiddleware(bidTokenRateLimit), async (c) =>
  bidResponse(c, await readOwnBid(c.req.param("token") ?? "")),
);
