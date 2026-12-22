import type { createRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limit";
import { defineMiddleware } from "void";

import { getRequestInfo } from "./request-state";

type RateLimitMiddlewareOptions = {
  identifier?: (c: Parameters<Parameters<typeof defineMiddleware>[0]>[0]) => string | undefined;
};

/**
 * Per-route limiter for `routes/api/*`: `defineHandler(rateLimitMiddleware(limit), handler)`.
 * Answers 429 with `{ error }`, `Retry-After` and the `X-RateLimit-*` headers once the bucket is full.
 */
export const rateLimitMiddleware = (
  limit: ReturnType<typeof createRateLimit>,
  options?: RateLimitMiddlewareOptions,
) => {
  return defineMiddleware(async (c, next) => {
    const ip = getRequestInfo().requestMetadata.ipAddress ?? "unknown";

    const result = await limit.check({
      ip,
      identifier: options?.identifier?.(c),
    });

    c.header("X-RateLimit-Limit", String(result.limit));
    c.header("X-RateLimit-Remaining", String(result.remaining));
    c.header("X-RateLimit-Reset", String(Math.ceil(result.reset.getTime() / 1000)));

    if (result.isLimited) {
      c.header(
        "Retry-After",
        String(Math.max(1, Math.ceil((result.reset.getTime() - Date.now()) / 1000))),
      );

      return c.json({ error: "Too many requests, please try again later." }, 429);
    }

    await next();
  });
};
