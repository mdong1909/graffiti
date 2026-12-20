import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { match } from 'ts-pattern';

import { db } from '@graffiti/db';
import { organisationClaims, organisationMonthlyStats, organisations } from '@graffiti/db/schema';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';

import { adminProcedure } from '../trpc';
import {
  ZFindOrganisationStatsRequestSchema,
  ZFindOrganisationStatsResponseSchema,
} from './find-organisation-stats.types';

export const findOrganisationStatsRoute = adminProcedure
  .input(ZFindOrganisationStatsRequestSchema)
  .output(ZFindOrganisationStatsResponseSchema)
  .query(async ({ input }) => {
    const { query, period, claimId, page, perPage, orderByColumn, orderByDirection } = input;

    return await findOrganisationStats({
      query,
      period,
      claimId,
      page,
      perPage,
      orderByColumn,
      orderByDirection,
    });
  });

type FindOrganisationStatsOptions = {
  query?: string;
  period?: string;
  claimId?: string;
  page?: number;
  perPage?: number;
  orderByColumn?: 'documentCount' | 'emailCount' | 'apiCount' | 'emailReports' | 'teamCount' | 'totalCount';
  orderByDirection?: 'asc' | 'desc';
};

export const findOrganisationStats = async ({
  query,
  period,
  claimId,
  page = 1,
  perPage = 10,
  orderByColumn,
  orderByDirection = 'desc',
}: FindOrganisationStatsOptions) => {
  const offset = Math.max(page - 1, 0) * perPage;

  // Stats are always scoped to a single month. Default to the current month when none is given.
  const resolvedPeriod = period ?? currentMonthlyPeriod();

  const totalCountExpression = sql<number>`(
    ${organisationMonthlyStats.documentCount}
    + ${organisationMonthlyStats.emailCount}
    + ${organisationMonthlyStats.apiCount}
  )`;

  // Organisation IDs are prefixed with `org_`. When the query uses that prefix it is
  // unambiguously an ID (or URL) lookup, so use indexed equality matches instead of
  // scanning every column with `ILIKE`.
  const queryFilter = match(query)
    .with(undefined, '', () => undefined)
    .when(
      (value) => value.startsWith('org_'),
      (value) => or(eq(organisations.id, value), eq(organisations.url, value)),
    )
    .otherwise((value) => or(ilike(organisations.name, `%${value}%`), ilike(organisations.url, `%${value}%`)));

  const where = and(
    eq(organisationMonthlyStats.period, resolvedPeriod),
    queryFilter,
    claimId ? eq(organisationClaims.originalSubscriptionClaimId, claimId) : undefined,
  );

  const direction = orderByDirection === 'asc' ? asc : desc;

  const orderBy = match(orderByColumn)
    .with('documentCount', () => [direction(organisationMonthlyStats.documentCount)])
    .with('emailCount', () => [direction(organisationMonthlyStats.emailCount)])
    .with('apiCount', () => [direction(organisationMonthlyStats.apiCount)])
    .with('emailReports', () => [direction(organisationMonthlyStats.emailReports)])
    .with('teamCount', () => [direction(sql`${sql.identifier('teamCount')}`)])
    .with('totalCount', () => [direction(totalCountExpression)])
    .with(undefined, () =>
      // Default ordering mirrors the desired SQL: email, api, document descending.
      [
        desc(organisationMonthlyStats.emailCount),
        desc(organisationMonthlyStats.apiCount),
        desc(organisationMonthlyStats.documentCount),
      ],
    )
    .exhaustive();

  const rows = await db
    .select({
      id: organisationMonthlyStats.id,
      organisationId: organisationMonthlyStats.organisationId,
      organisationName: organisations.name,
      originalClaimId: organisationClaims.originalSubscriptionClaimId,
      period: organisationMonthlyStats.period,
      documentCount: organisationMonthlyStats.documentCount,
      emailCount: organisationMonthlyStats.emailCount,
      apiCount: organisationMonthlyStats.apiCount,
      emailReports: organisationMonthlyStats.emailReports,
      documentQuota: organisationClaims.documentQuota,
      emailQuota: organisationClaims.emailQuota,
      apiQuota: organisationClaims.apiQuota,
      // Teams have no monthly history, so this is the current count for every period.
      teamCount: sql<number>`(
        select count("Team"."id")
        from "Team"
        where "Team"."organisationId" = ${organisations.id}
      )`.as('teamCount'),
      totalCount: totalCountExpression.as('totalCount'),
      totalRows: sql<number>`count(*) over()`.as('totalRows'),
    })
    .from(organisationMonthlyStats)
    .innerJoin(organisations, eq(organisations.id, organisationMonthlyStats.organisationId))
    .leftJoin(organisationClaims, eq(organisationClaims.id, organisations.organisationClaimId))
    .where(where)
    .orderBy(...orderBy, asc(organisationMonthlyStats.id))
    .limit(perPage)
    .offset(offset);

  const count = rows.length > 0 ? Number(rows[0].totalRows) : 0;

  const data = rows.map((row) => ({
    id: row.id,
    organisationId: row.organisationId,
    organisationName: row.organisationName,
    originalClaimId: row.originalClaimId,
    period: row.period,
    documentCount: Number(row.documentCount),
    emailCount: Number(row.emailCount),
    apiCount: Number(row.apiCount),
    emailReports: Number(row.emailReports),
    teamCount: Number(row.teamCount),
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
