import { isUen, normalizeUen } from "@graffiti/shared/vendors/uen.ts";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { lookUpUenRateLimit } from "~/server/rate-limit/rate-limits";
import { findBidPage } from "~/tools/tenders/bids.server";
import { lookUpUen } from "~/tools/tenders/look-up-uen.server";

/** What ACRA's register says about the UEN in `uen`, for the vendor with this link to check before they bid. */
export const GET = defineHandler(rateLimitMiddleware(lookUpUenRateLimit), async (c) => {
  const page = await findBidPage(c.req.param("token") ?? "");

  if (!page || page.isClosed) {
    return c.json({ error: "This link can’t be used to bid." }, 404);
  }

  const uen = normalizeUen(c.req.query("uen") ?? "");

  if (!isUen(uen)) {
    return c.json({ error: "That isn’t a UEN." }, 400);
  }

  return c.json({ entry: await lookUpUen(uen) });
});
