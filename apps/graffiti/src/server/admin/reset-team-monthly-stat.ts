import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "../../../db/client";
import { teamMonthlyStats } from "../../../db/schema/index";

type ResetTeamMonthlyStatOptions = {
  teamId: number;
  counter: "document" | "email" | "api";
};

/**
 * Zeroes one of a team's counters for the current month.
 */
export const resetTeamMonthlyStat = async ({ teamId, counter }: ResetTeamMonthlyStatOptions) => {
  const period = currentMonthlyPeriod();

  logger.info({
    teamId,
    counter,
    period,
  });

  const data = match(counter)
    .with("document", () => ({
      documentCount: 0,
    }))
    .with("email", () => ({
      emailCount: 0,
    }))
    .with("api", () => ({
      apiCount: 0,
    }))
    .exhaustive();

  const updated = await db
    .update(teamMonthlyStats)
    .set(data)
    .where(and(eq(teamMonthlyStats.teamId, teamId), eq(teamMonthlyStats.period, period)))
    .returning({
      id: teamMonthlyStats.id,
    });

  if (updated.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Monthly stat not found",
    });
  }
};
