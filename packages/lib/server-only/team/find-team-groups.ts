import { db } from '@graffiti/db';
import type { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import {
  organisationGroupMembers,
  organisationGroups,
  organisationMembers,
  teamGroups,
  teams,
  users,
} from '@graffiti/db/schema';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { and, asc, desc, eq, exists, ilike, inArray, sql } from 'drizzle-orm';

export type FindTeamGroupsOptions = {
  userId: number;
  teamId: number;
  teamGroupId?: string;
  types?: Array<OrganisationGroupType>;
  organisationRoles?: Array<OrganisationMemberRole>;
  query?: string;
  page?: number;
  perPage?: number;
};

export const findTeamGroups = async ({
  userId,
  teamId,
  teamGroupId,
  types = [],
  organisationRoles = [],
  query,
  page = 1,
  perPage = 10,
}: FindTeamGroupsOptions) => {
  const whereClause = and(
    exists(
      db
        .select({ id: teams.id })
        .from(teams)
        .where(and(eq(teams.id, teamGroups.teamId), buildTeamAccessCondition(teams, { teamId, userId }))),
    ),
    teamGroupId === undefined ? undefined : eq(teamGroups.id, teamGroupId),
    organisationRoles.length > 0 ? inArray(organisationGroups.organisationRole, organisationRoles) : undefined,
    types.length > 0 ? inArray(organisationGroups.type, types) : undefined,
    query ? ilike(organisationGroups.name, `%${query}%`) : undefined,
  );

  const [pageRows, count] = await Promise.all([
    db
      .select({ id: teamGroups.id })
      .from(teamGroups)
      .innerJoin(organisationGroups, eq(organisationGroups.id, teamGroups.organisationGroupId))
      .where(whereClause)
      .orderBy(desc(organisationGroups.name), asc(teamGroups.id))
      .offset(Math.max(page - 1, 0) * perPage)
      .limit(perPage),
    db
      .select({ count: sql<string>`count(*)` })
      .from(teamGroups)
      .innerJoin(organisationGroups, eq(organisationGroups.id, teamGroups.organisationGroupId))
      .where(whereClause)
      .then(([row]) => Number(row.count)),
  ]);

  const groupIds = pageRows.map((row) => row.id);

  const groups =
    groupIds.length === 0
      ? []
      : await db.query.teamGroups.findMany({
          where: inArray(teamGroups.id, groupIds),
          columns: {
            id: true,
            teamRole: true,
            teamId: true,
          },
          with: {
            organisationGroup: {
              columns: {
                id: true,
                name: true,
                type: true,
              },
            },
          },
        });

  const organisationGroupIds = groups.map((group) => group.organisationGroup.id);

  const memberRows =
    organisationGroupIds.length === 0
      ? []
      : await db
          .select({
            groupId: organisationGroupMembers.groupId,
            id: organisationMembers.id,
            userId: users.id,
            name: users.name,
            email: users.email,
            avatarImageId: users.avatarImageId,
          })
          .from(organisationGroupMembers)
          .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
          .innerJoin(users, eq(users.id, organisationMembers.userId))
          .where(inArray(organisationGroupMembers.groupId, organisationGroupIds));

  const groupsById = new Map(groups.map((group) => [group.id, group]));
  const data = groupIds.flatMap((id) => groupsById.get(id) ?? []);

  const mappedData = data.map((group) => ({
    id: group.id,
    teamId: group.teamId,
    teamRole: group.teamRole,
    name: group.organisationGroup.name || '',
    organisationGroupId: group.organisationGroup.id,
    organisationGroupType: group.organisationGroup.type,
    members: memberRows
      .filter((member) => member.groupId === group.organisationGroup.id)
      .map((member) => ({
        id: member.id,
        userId: member.userId,
        name: member.name || '',
        email: member.email,
        avatarImageId: member.avatarImageId,
      })),
  }));

  return {
    data: mappedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof mappedData>;
};
