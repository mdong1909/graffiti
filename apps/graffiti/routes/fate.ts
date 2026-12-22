import { apiFateRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limits";
import { createFateFetchHandler } from "@nkzw/fate/server";
import { defineHandler } from "void";

import { fateServer } from "../src/server/fate/server";
import { rateLimitMiddleware } from "../src/server/rate-limit";

// Not `defineVoidFateRoute` from `void-fate/server`: that one also needs the live stream, and graffiti has no live
// updates yet.
const handleFate = createFateFetchHandler(fateServer);

const handler = defineHandler(rateLimitMiddleware(apiFateRateLimit), (c) =>
  handleFate(c.req.raw, c),
);

export const GET = handler;
export const POST = handler;
