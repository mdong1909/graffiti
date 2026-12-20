import type { SQL } from 'drizzle-orm';
import { and, asc, desc, eq, exists, ilike, or, sql } from 'drizzle-orm';
import { match } from 'ts-pattern';

import { db } from '@graffiti/db';
import { DocumentStatus, EnvelopeType } from '@graffiti/db/enums';
import { organisations, teams } from '@graffiti/db/schema';
import type { DateRange } from '@graffiti/lib/types/search-params';

export type OrganisationInsights = {
  id: number;
  name: string;
  signingVolume: number;
  createdAt: Date;
  teamCount?: number;
  memberCount?: number;
};

export type GetSigningVolumeOptions = {
  search?: string;
  page?: number;
  perPage?: number;
  sortBy?: 'name' | 'createdAt' | 'signingVolume';
  sortOrder?: 'asc' | 'desc';
};

export type GetOrganisationInsightsOptions = GetSigningVolumeOptions & {
  dateRange?: DateRange;
  startDate?: Date;
  endDate?: Date;
};

export async function getOrganisationInsights({
  search = '',
  page = 1,
  perPage = 10,
  sortBy = 'signingVolume',
  sortOrder = 'desc',
  dateRange = 'last30days',
  startDate,
  endDate,
}: GetOrganisationInsightsOptions) {
  const offset = Math.max(page - 1, 0) * perPage;

  const now = new Date();
  let dateCondition: SQL;

  if (startDate && endDate) {
    dateCondition = sql`e."createdAt" >= ${startDate.toISOString()} AND e."createdAt" <= ${endDate.toISOString()}`;
  } else {
    switch (dateRange) {
      case 'last30days': {
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        dateCondition = sql`e."createdAt" >= ${thirtyDaysAgo.toISOString()}`;
        break;
      }
      case 'last90days': {
        const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        dateCondition = sql`e."createdAt" >= ${ninetyDaysAgo.toISOString()}`;
        break;
      }
      case 'lastYear': {
        const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
        dateCondition = sql`e."createdAt" >= ${oneYearAgo.toISOString()}`;
        break;
      }
      case 'allTime':
      default:
        dateCondition = sql`1=1`;
        break;
    }
  }

  const searchPattern = `%${search}%`;

  const where = or(
    ilike(organisations.name, searchPattern),
    exists(
      db
        .select({ id: teams.id })
        .from(teams)
        .where(and(eq(teams.organisationId, organisations.id), ilike(teams.name, searchPattern))),
    ),
  );

  const sortColumn = match(sortBy)
    .with('name', () => sql`${sql.identifier('name')}`)
    .with('createdAt', () => sql`${sql.identifier('createdAt')}`)
    .otherwise(() => sql`${sql.identifier('signingVolume')}`);

  const direction = sortBy === 'name' || sortBy === 'createdAt' || sortBy === 'signingVolume' ? sortOrder : 'desc';

  const [results, count] = await Promise.all([
    db
      .select({
        id: organisations.id,
        createdAt: organisations.createdAt,
        name: sql<string>`COALESCE("Organisation"."name", 'Unknown')`.as('name'),
        teamCount: sql<string>`(
          select count(t.id)
          from "Team" as t
          where t."organisationId" = "Organisation"."id"
        )`.as('teamCount'),
        memberCount: sql<string>`(
          select count(om.id)
          from "OrganisationMember" as om
          where om."organisationId" = "Organisation"."id"
        )`.as('memberCount'),
        signingVolume: sql<string>`(
          select count(e.id)
          from "Envelope" as e
          inner join "Team" as t on t.id = e."teamId"
          where t."organisationId" = "Organisation"."id"
            and e.status = ${DocumentStatus.COMPLETED}
            and e."deletedAt" is null
            and e.type = ${EnvelopeType.DOCUMENT}
            and ${dateCondition}
        )`.as('signingVolume'),
      })
      .from(organisations)
      .where(where)
      .orderBy(direction === 'asc' ? asc(sortColumn) : desc(sortColumn))
      .limit(perPage)
      .offset(offset),
    db.$count(organisations, where),
  ]);

  return {
    organisations: results.map((result) => ({
      ...result,
      teamCount: Number(result.teamCount),
      memberCount: Number(result.memberCount),
      signingVolume: Number(result.signingVolume),
    })),
    totalPages: Math.ceil(count / perPage),
  };
}
