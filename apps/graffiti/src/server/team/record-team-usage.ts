import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMonthlyStats } from "../../../db/schema/index";

const COUNTER_COLUMN = {
  document: "documentCount",
  email: "emailCount",
} as const;

type RecordTeamUsageOptions = {
  estateId: number;
  type: keyof typeof COUNTER_COLUMN;
  count: number;
};

/**
 * Adds to the team's counts for the current month, which the admin stats show. A failed write is logged rather
 * than thrown, so counting never blocks the document or email being counted.
 */
export const recordTeamUsage = async ({ estateId, type, count }: RecordTeamUsageOptions) => {
  if (count === 0) {
    return;
  }

  const column = COUNTER_COLUMN[type];

  await db
    .insert(estateMonthlyStats)
    .values({
      id: generateDatabaseId("estate_monthly_stat"),
      estateId,
      period: currentMonthlyPeriod(),
      [column]: count,
    })
    .onConflictDoUpdate({
      target: [estateMonthlyStats.estateId, estateMonthlyStats.period],
      set: {
        [column]: sql`${estateMonthlyStats[column]} + ${count}`,
      },
    })
    .catch((error: unknown) => {
      logger.error({
        msg: "Failed to record team usage",
        estateId,
        error,
      });
    });
};
