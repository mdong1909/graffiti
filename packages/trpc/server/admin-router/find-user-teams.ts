import { and, desc, eq, exists, ilike } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { db } from '@graffiti/db';
import { organisationGroupMembers, organisationMembers, teamGroups, teams } from '@graffiti/db/schema';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { getHighestTeamRoleInGroup } from '@graffiti/lib/utils/teams';

import { adminProcedure } from '../trpc';
import { ZFindUserTeamsRequestSchema, ZFindUserTeamsResponseSchema } from './find-user-teams.types';

export const findUserTeamsRoute = adminProcedure
  .input(ZFindUserTeamsRequestSchema)
  .output(ZFindUserTeamsResponseSchema)
  .query(async ({ input }) => {
    const { userId, query, page, perPage } = input;

    return await findUserTeams({
      userId,
      query,
      page,
      perPage,
    });
  });

type FindUserTeamsOptions = {
  userId: number;
  query?: string;
  page?: number;
  perPage?: number;
};

const findUserTeams = async ({ userId, query, page = 1, perPage = 10 }: FindUserTeamsOptions) => {
  const isUserInGroup = (organisationGroupId: AnyPgColumn) =>
    exists(
      db
        .select({ id: organisationGroupMembers.id })
        .from(organisationGroupMembers)
        .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
        .where(and(eq(organisationGroupMembers.groupId, organisationGroupId), eq(organisationMembers.userId, userId))),
    );

  const buildWhere = (team: Pick<typeof teams, 'id' | 'name'>) =>
    and(
      exists(
        db
          .select({ id: teamGroups.id })
          .from(teamGroups)
          .where(and(eq(teamGroups.teamId, team.id), isUserInGroup(teamGroups.organisationGroupId))),
      ),
      query && query.length > 0 ? ilike(team.name, `%${query}%`) : undefined,
    );

  const [data, count] = await Promise.all([
    db.query.teams.findMany({
      where: (team) => buildWhere(team),
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: desc(teams.createdAt),
      with: {
        organisation: {
          columns: {
            id: true,
            name: true,
            url: true,
          },
        },
        teamGroups: {
          where: (teamGroup) => isUserInGroup(teamGroup.organisationGroupId),
        },
      },
    }),
    db.$count(teams, buildWhere(teams)),
  ]);

  const mappedData = data.map((team) => ({
    id: team.id,
    name: team.name,
    url: team.url,
    createdAt: team.createdAt,
    teamRole: getHighestTeamRoleInGroup(team.teamGroups),
    organisation: team.organisation,
  }));

  return {
    data: mappedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof mappedData>;
};
