import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "@graffiti/db";
import { teamClaims, teamMonthlyStats, teams } from "@graffiti/db/schema";
import type { FindResultResponse } from "@graffiti/lib/types/search-params";
import { currentMonthlyPeriod } from "@graffiti/lib/universal/monthly-period";

type FindTeamStatsOptions = {
  query?: string;
  period?: string;
  claimId?: string;
  page?: number;
  perPage?: number;
  orderByColumn?: "documentCount" | "emailCount" | "apiCount" | "emailReports" | "totalCount";
  orderByDirection?: "asc" | "desc";
};

/**
 * A page of teams' usage for one month, the current one by default, for the admin team stats page.
 */
export const findTeamStats = async ({
  query,
  period,
  claimId,
  page = 1,
  perPage = 10,
  orderByColumn,
  orderByDirection = "desc",
}: FindTeamStatsOptions) => {
  const offset = Math.max(page - 1, 0) * perPage;

  // Stats are always scoped to a single month. Default to the current month when none is given.
  const resolvedPeriod = period ?? currentMonthlyPeriod();

  const totalCountExpression = sql<number>`(
    ${teamMonthlyStats.documentCount}
    + ${teamMonthlyStats.emailCount}
    + ${teamMonthlyStats.apiCount}
  )`;

  // A number is a team id lookup, which an indexed equality match answers without scanning every name.
  const queryFilter = match(query)
    .with(undefined, "", () => undefined)
    .when(
      (value) => /^\d+$/.test(value),
      (value) => eq(teams.id, Number(value)),
    )
    .otherwise((value) => or(ilike(teams.name, `%${value}%`), ilike(teams.url, `%${value}%`)));

  const where = and(
    eq(teamMonthlyStats.period, resolvedPeriod),
    queryFilter,
    claimId ? eq(teamClaims.originalSubscriptionClaimId, claimId) : undefined,
  );

  const direction = orderByDirection === "asc" ? asc : desc;

  const orderBy = match(orderByColumn)
    .with("documentCount", () => [direction(teamMonthlyStats.documentCount)])
    .with("emailCount", () => [direction(teamMonthlyStats.emailCount)])
    .with("apiCount", () => [direction(teamMonthlyStats.apiCount)])
    .with("emailReports", () => [direction(teamMonthlyStats.emailReports)])
    .with("totalCount", () => [direction(totalCountExpression)])
    .with(undefined, () =>
      // Default ordering mirrors the desired SQL: email, api, document descending.
      [
        desc(teamMonthlyStats.emailCount),
        desc(teamMonthlyStats.apiCount),
        desc(teamMonthlyStats.documentCount),
      ],
    )
    .exhaustive();

  const rows = await db
    .select({
      id: teamMonthlyStats.id,
      teamId: teamMonthlyStats.teamId,
      teamName: teams.name,
      originalClaimId: teamClaims.originalSubscriptionClaimId,
      period: teamMonthlyStats.period,
      documentCount: teamMonthlyStats.documentCount,
      emailCount: teamMonthlyStats.emailCount,
      apiCount: teamMonthlyStats.apiCount,
      emailReports: teamMonthlyStats.emailReports,
      documentQuota: teamClaims.documentQuota,
      emailQuota: teamClaims.emailQuota,
      apiQuota: teamClaims.apiQuota,
      totalCount: totalCountExpression.as("totalCount"),
      totalRows: sql<number>`count(*) over()`.as("totalRows"),
    })
    .from(teamMonthlyStats)
    .innerJoin(teams, eq(teams.id, teamMonthlyStats.teamId))
    .leftJoin(teamClaims, eq(teamClaims.id, teams.teamClaimId))
    .where(where)
    .orderBy(...orderBy, asc(teamMonthlyStats.id))
    .limit(perPage)
    .offset(offset);

  const count = rows.length > 0 ? Number(rows[0].totalRows) : 0;

  const data = rows.map((row) => ({
    id: row.id,
    teamId: row.teamId,
    teamName: row.teamName,
    originalClaimId: row.originalClaimId,
    period: row.period,
    documentCount: Number(row.documentCount),
    emailCount: Number(row.emailCount),
    apiCount: Number(row.apiCount),
    emailReports: Number(row.emailReports),
    documentQuota: row.documentQuota === null ? null : Number(row.documentQuota),
    emailQuota: row.emailQuota === null ? null : Number(row.emailQuota),
    apiQuota: row.apiQuota === null ? null : Number(row.apiQuota),
    totalCount: Number(row.totalCount),
  }));

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
