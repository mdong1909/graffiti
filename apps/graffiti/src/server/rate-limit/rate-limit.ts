import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { and, eq, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { rateLimits } from "../../../db/schema/index";

const incrementCounter = async (options: {
  key: string;
  action: string;
  bucket: Date;
  count: number;
}) => {
  const [row] = await db
    .insert(rateLimits)
    .values(options)
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.action, rateLimits.bucket],
      set: {
        count: sql`${rateLimits.count} + ${options.count}`,
      },
    })
    .returning();

  return row;
};

type RateLimitBypass = () => boolean;

let shouldBypassRateLimits: RateLimitBypass = () => false;

// The app decides, because only it can tell a dev or test run from production.
export const setRateLimitBypass = (bypass: RateLimitBypass) => {
  shouldBypassRateLimits = bypass;
};

const WINDOW_UNITS = ["s", "m", "h", "d"] as const;

type WindowUnit = (typeof WINDOW_UNITS)[number];
type WindowStr = `${number}${WindowUnit}`;

type RateLimitConfig = {
  action: string;
  max: number;
  globalMax?: number;
  window: WindowStr;
  /** Refuse verification when the attempt counters cannot be persisted. */
  failClosed?: boolean;
};

type CheckParams = {
  /**
   * Undefined when the address is unknown, as on a local server. Then only the identifier is counted: one bucket for
   * every unknown address would let one caller use up everyone's limit.
   */
  ip: string | undefined;
  identifier?: string;
  /** Number of units to consume in this check. Defaults to 1. */
  count?: number;
};

export type RateLimitCheckResult = {
  isLimited: boolean;
  remaining: number;
  limit: number;
  reset: Date;
};

/**
 * Parse window string (e.g., '1h', '15m', '30s') to milliseconds.
 */
const parseWindow = (window: WindowStr): number => {
  const value = Number.parseInt(window.slice(0, -1), 10);
  const unit = parseOneOf(WINDOW_UNITS, window.slice(-1));

  const multipliers: Record<WindowUnit, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * multipliers[unit];
};

/**
 * Compute the current time bucket for the given window size.
 */
const getBucket = (windowMs: number): Date => {
  const now = Date.now();

  return new Date(now - (now % windowMs));
};

/**
 * Create a rate limiter with the given configuration.
 *
 * Uses bucketed counters in the database for distributed rate limiting
 * across multiple instances. Each check atomically increments the counter
 * and returns the new count.
 */
export const createRateLimit = (config: RateLimitConfig) => {
  const windowMs = parseWindow(config.window);

  return {
    /**
     * Forgets an identifier's attempts in the current window, for a check that counts wrong answers only.
     */
    async reset(identifier: string) {
      await db
        .delete(rateLimits)
        .where(
          and(
            eq(rateLimits.key, `id:${identifier}`),
            eq(rateLimits.action, config.action),
            eq(rateLimits.bucket, getBucket(windowMs)),
          ),
        );
    },

    async check(params: CheckParams): Promise<RateLimitCheckResult> {
      const bucket = getBucket(windowMs);
      const reset = new Date(bucket.getTime() + windowMs);
      const ipLimit = config.globalMax ?? config.max;
      const count = params.count ?? 1;

      if (shouldBypassRateLimits()) {
        return {
          isLimited: false,
          remaining: ipLimit,
          limit: ipLimit,
          reset,
        };
      }

      try {
        const ipResult =
          params.ip === undefined
            ? undefined
            : await incrementCounter({
                key: `ip:${params.ip}`,
                action: config.action,
                bucket,
                count,
              });

        // Check IP against globalMax if set, or against max if no identifier is provided.
        let ipCheckLimit = config.globalMax;

        if (!params.identifier) {
          ipCheckLimit = config.max;
        }

        if (ipCheckLimit && ipResult && ipResult.count > ipCheckLimit) {
          logger.warn({
            msg: "Rate limit exceeded",
            action: config.action,
            keyType: "ip",
            key: params.ip,
            count: ipResult.count,
            limit: ipCheckLimit,
          });

          return {
            isLimited: true,
            remaining: 0,
            limit: ipCheckLimit,
            reset,
          };
        }

        // Upsert the identifier counter if provided.
        if (params.identifier) {
          const identifierResult = await incrementCounter({
            key: `id:${params.identifier}`,
            action: config.action,
            bucket,
            count,
          });

          if (identifierResult.count > config.max) {
            logger.warn({
              msg: "Rate limit exceeded",
              action: config.action,
              keyType: "identifier",
              key: params.identifier,
              count: identifierResult.count,
              limit: config.max,
            });

            return {
              isLimited: true,
              remaining: 0,
              limit: config.max,
              reset,
            };
          }

          return {
            isLimited: false,
            remaining: Math.max(0, config.max - identifierResult.count),
            limit: config.max,
            reset,
          };
        }

        return {
          isLimited: false,
          remaining: Math.max(0, ipLimit - (ipResult?.count ?? 0)),
          limit: ipLimit,
          reset,
        };
      } catch (error) {
        if (config.failClosed) {
          logger.error({
            msg: "Rate limit check failed, refusing verification",
            action: config.action,
            error,
          });

          throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
            message: "Verification temporarily unavailable, please try again later.",
            statusCode: 503,
          });
        }

        // Fail-open: if the rate limit DB query fails, allow the request through.
        logger.error({
          msg: "Rate limit check failed, failing open",
          action: config.action,
          error,
        });

        const limit = params.identifier ? config.max : ipLimit;

        return {
          isLimited: false,
          remaining: limit,
          limit,
          reset,
        };
      }
    },
  };
};
