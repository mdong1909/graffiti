import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { RateLimitCheckResult } from "./rate-limit";

/**
 * Helper for inline rate limit checks in tRPC routes.
 *
 * Throws an AppError with TOO_MANY_REQUESTS code if limited.
 */
export const assertRateLimit = (result: RateLimitCheckResult): void => {
  if (result.isLimited) {
    const retryAfter = String(Math.max(1, Math.ceil((result.reset.getTime() - Date.now()) / 1000)));

    throw new AppError(AppErrorCode.TOO_MANY_REQUESTS, {
      message: "Too many requests, please try again later.",
      headers: {
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Reset": String(Math.ceil(result.reset.getTime() / 1000)),
        "Retry-After": retryAfter,
      },
    });
  }
};
