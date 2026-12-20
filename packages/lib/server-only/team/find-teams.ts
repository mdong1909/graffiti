import { db } from '@graffiti/db';
import { teams } from '@graffiti/db/schema';
import type { Team } from '@graffiti/db/types';
import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, getTableColumns, ilike } from 'drizzle-orm';

import type { FindResultResponse } from '../../types/search-params';
import { getHighestTeamRoleInGroup } from '../../utils/teams';
import { buildUserInOrganisationGroupCondition, buildTeamAccessCondition } from './team-access';

export interface FindTeamsOptions {
  userId: number;
  organisationId: string;
  query?: string;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof Team;
    direction: 'asc' | 'desc';
  };
}

export const findTeams = async ({
  userId,
  organisationId,
  query,
  page = 1,
  perPage = 10,
  orderBy,
}: FindTeamsOptions) => {
  const orderByColumn = orderBy?.column ?? 'name';
  const orderByDirection = orderBy?.direction ?? 'desc';

  const whereClause = (team: { id: AnyColumn; organisationId: AnyColumn; name: AnyColumn }) =>
    and(
      eq(team.organisationId, organisationId),
      buildTeamAccessCondition(team, { teamId: undefined, userId }),
      query && query.length > 0 ? ilike(team.name, `%${query}%`) : undefined,
    );

  const orderByColumnSql = getTableColumns(teams)[orderByColumn];

  const [data, count] = await Promise.all([
    db.query.teams.findMany({
      where: whereClause,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: orderByDirection === 'asc' ? asc(orderByColumnSql) : desc(orderByColumnSql),
      with: {
        teamGroups: {
          where: (teamGroup) => buildUserInOrganisationGroupCondition(teamGroup.organisationGroupId, userId),
        },
      },
    }),
    db.$count(teams, whereClause(teams)),
  ]);

  const maskedData = data.map((team) => ({
    ...team,
    currentTeamRole: getHighestTeamRoleInGroup(team.teamGroups),
  }));

  return {
    data: maskedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof maskedData>;
};
