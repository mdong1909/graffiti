import { eq } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "@graffiti/db";
import { teams } from "@graffiti/db/schema";
import type { TeamClaim } from "@graffiti/db/types";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { ZRateLimitArraySchema } from "../../types/subscription";
import { checkMonthlyQuota } from "./check-monthly-quota";
import { checkTeamRateLimits } from "./check-team-rate-limits";
import { isRateLimitBypassed } from "./rate-limit";
import type { LimitCounter } from "./types";

type AssertTeamRatesAndLimitsOptions = {
  teamId: number;

  /**
   * The team claim to use. If not provided, it will be loaded from the database.
   */
  teamClaim?: TeamClaim;

  /**
   * Units to reserve. Must be >= 0.
   */
  count: number;

  /**
   * The type of rate limit to assert.
   */
  type: LimitCounter;
};

export const assertTeamRatesAndLimits = async (
  opts: AssertTeamRatesAndLimitsOptions,
): Promise<void> => {
  if (isRateLimitBypassed()) {
    return;
  }

  const { count } = opts;
  let { teamClaim } = opts;

  // Nothing to reserve, treat as a no-op.
  if (count === 0) {
    return;
  }

  if (count < 0) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Count must be greater than or equal to 0",
    });
  }

  if (!teamClaim) {
    const team = await db.query.teams.findFirst({
      where: eq(teams.id, opts.teamId),
      columns: {
        id: true,
      },
      with: {
        teamClaim: true,
      },
    });

    if (!team) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Team not found",
      });
    }

    teamClaim = team.teamClaim;
  }

  const { rateLimits, quota } = match(opts.type)
    .with("api", () => ({
      rateLimits: ZRateLimitArraySchema.parse(teamClaim.apiRateLimits),
      quota: teamClaim.apiQuota,
    }))
    .with("document", () => ({
      rateLimits: ZRateLimitArraySchema.parse(teamClaim.documentRateLimits),
      quota: teamClaim.documentQuota,
    }))
    .with("email", () => ({
      rateLimits: ZRateLimitArraySchema.parse(teamClaim.emailRateLimits),
      quota: teamClaim.emailQuota,
    }))
    .exhaustive();

  await checkTeamRateLimits({
    teamId: opts.teamId,
    counter: opts.type,
    entries: rateLimits,
    count,
  });

  await checkMonthlyQuota({
    teamId: opts.teamId,
    counter: opts.type,
    quota,
    count,
  });
};
