import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TRateLimitArray } from "../../types/subscription";
import { createRateLimit, isWindowStr } from "./rate-limit";
import type { LimitCounter } from "./types";

type CheckTeamRateLimitsOptions = {
  teamId: number;
  counter: LimitCounter;
  entries: TRateLimitArray;
  count: number;
};

/**
 * Enforce a team's windowed rate limits.
 *
 * Each window is checked against a bucketed counter keyed to the team.
 * `count` units are consumed per check (e.g. a batch of reminder emails).
 */
export const checkTeamRateLimits = async (opts: CheckTeamRateLimitsOptions): Promise<void> => {
  for (const entry of opts.entries) {
    const { window } = entry;

    if (!isWindowStr(window)) {
      throw new Error(`Invalid rate limit window: ${window}`);
    }

    const limiter = createRateLimit({
      action: `team.${opts.counter}.${window}`,
      max: entry.max,
      window,
    });

    // There's no real IP, so the team ID is the key.
    const result = await limiter.check({ ip: `team:${opts.teamId}`, count: opts.count });

    if (result.isLimited) {
      throw new AppError(AppErrorCode.TOO_MANY_REQUESTS, {
        // The team rate limits E2E spec matches this message to tell these limits from the global ones.
        message:
          "Too many requests, please try again later. Contact support if you require higher limits.",
        headers: {
          "X-RateLimit-Limit": String(entry.max),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(result.reset.getTime() / 1000)),
          "Retry-After": String(
            Math.max(1, Math.ceil((result.reset.getTime() - Date.now()) / 1000)),
          ),
        },
      });
    }
  }
};
