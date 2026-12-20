import { db } from '@graffiti/db';
import { organisationMembers, users } from '@graffiti/db/schema';
import type { OrganisationMember } from '@graffiti/db/types';
import { and, asc, desc, eq, getTableColumns, ilike, inArray, or, sql } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { FindResultResponse } from '../../types/search-params';
import { getHighestOrganisationRoleInGroup } from '../../utils/organisations';
import { getHighestTeamRoleInGroup } from '../../utils/teams';
import { isOrganisationMemberInTeam } from './team-access';

export interface FindTeamMembersOptions {
  userId: number;
  teamId: number;
  query?: string;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof OrganisationMember | 'name';
    direction: 'asc' | 'desc';
  };
}

export const findTeamMembers = async ({
  userId,
  teamId,
  query,
  page = 1,
  perPage = 10,
  orderBy,
}: FindTeamMembersOptions) => {
  const orderByColumn = orderBy?.column ?? 'name';
  const orderByDirection = orderBy?.direction ?? 'desc';

  // Check that the user belongs to the team they are trying to find members in.
  const userTeam = await db.query.organisationMembers.findFirst({
    where: and(eq(organisationMembers.userId, userId), isOrganisationMemberInTeam(organisationMembers.id, teamId)),
    columns: {
      id: true,
    },
  });

  if (!userTeam) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const whereClause = and(
    isOrganisationMemberInTeam(organisationMembers.id, teamId),
    query && query.length > 0 ? or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`)) : undefined,
  );

  // Name field is nested in the user so we order by the joined user column.
  const orderByColumnSql = orderByColumn === 'name' ? users.name : getTableColumns(organisationMembers)[orderByColumn];

  const [pageRows, count] = await Promise.all([
    db
      .select({ id: organisationMembers.id })
      .from(organisationMembers)
      .innerJoin(users, eq(users.id, organisationMembers.userId))
      .where(whereClause)
      .orderBy(orderByDirection === 'asc' ? asc(orderByColumnSql) : desc(orderByColumnSql), asc(organisationMembers.id))
      .offset(Math.max(page - 1, 0) * perPage)
      .limit(perPage),
    db
      .select({ count: sql<string>`count(*)` })
      .from(organisationMembers)
      .innerJoin(users, eq(users.id, organisationMembers.userId))
      .where(whereClause)
      .then(([row]) => Number(row.count)),
  ]);

  const memberIds = pageRows.map((row) => row.id);

  const members =
    memberIds.length === 0
      ? []
      : await db.query.organisationMembers.findMany({
          where: inArray(organisationMembers.id, memberIds),
          with: {
            user: {
              columns: {
                id: true,
                email: true,
                name: true,
                avatarImageId: true,
              },
            },
            organisationGroupMembers: {
              with: {
                group: {
                  with: {
                    teamGroups: true,
                  },
                },
              },
            },
          },
        });

  const membersById = new Map(members.map((member) => [member.id, member]));
  const data = memberIds.flatMap((id) => membersById.get(id) ?? []);

  // same as get-team-members.
  const mappedData = data.map((member) => ({
    id: member.id,
    userId: member.userId,
    createdAt: member.createdAt,
    email: member.user.email,
    name: member.user.name,
    avatarImageId: member.user.avatarImageId,
    // Filter teamGroups to only include the current team
    teamRole: getHighestTeamRoleInGroup(
      member.organisationGroupMembers.flatMap(({ group }) => group.teamGroups.filter((tg) => tg.teamId === teamId)),
    ),
    teamRoleGroupType: member.organisationGroupMembers[0].group.type,
    organisationRole: getHighestOrganisationRoleInGroup(member.organisationGroupMembers.flatMap(({ group }) => group)),
  }));

  return {
    data: mappedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof mappedData>;
};
