import { db } from "@graffiti/db";
import { teamMonthlyStats } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { currentMonthlyPeriod } from "../../universal/monthly-period";
import { computeQuotaFlags } from "../rate-limit/compute-quota-flags";
import { buildTeamAccessCondition } from "./team-access";

type GetTeamQuotaFlagsOptions = {
  userId: number;
  teamId: number;
};

/**
 * Whether the team's monthly quotas are exceeded or nearly so, as booleans only: usage counts and caps never
 * reach the client. Any member of the team may see them.
 */
export const getTeamQuotaFlags = async ({ userId, teamId }: GetTeamQuotaFlagsOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) => buildTeamAccessCondition(team, { teamId, userId }),
    with: {
      teamClaim: true,
      monthlyStats: {
        where: eq(teamMonthlyStats.period, currentMonthlyPeriod()),
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  return computeQuotaFlags({
    quotas: {
      documentQuota: team.teamClaim.documentQuota,
      emailQuota: team.teamClaim.emailQuota,
      apiQuota: team.teamClaim.apiQuota,
    },
    usage: team.monthlyStats[0] ?? undefined,
  });
};
