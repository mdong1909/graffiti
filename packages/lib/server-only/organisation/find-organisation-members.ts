import { db } from '@graffiti/db';
import { organisationGroupMembers, organisationMembers, teamGroups, users } from '@graffiti/db/schema';
import { and, desc, eq, ilike, inArray, notExists, or, sql } from 'drizzle-orm';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { FindResultResponse } from '../../types/search-params';
import { getHighestOrganisationRoleInGroup } from '../../utils/organisations';
import { buildOrganisationAccessCondition } from './organisation-access';

type FindOrganisationMembersOptions = {
  userId: number;
  organisationId: string;
  query?: string;
  page?: number;
  perPage?: number;
  excludeTeamId?: number;
};

const findOrganisationMemberRows = async ({
  userId,
  organisationId,
  query,
  page = 1,
  perPage = 10,
  excludeTeamId,
}: FindOrganisationMembersOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) => buildOrganisationAccessCondition(organisation, { organisationId, userId }),
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const whereClause = and(
    eq(organisationMembers.organisationId, organisation.id),
    query ? or(ilike(users.email, `%${query}%`), ilike(users.name, `%${query}%`)) : undefined,
    // Exclude organisation members who are already part of the given team —
    // i.e. they belong to an organisation group that has a team-group entry
    // pointing at the team.
    excludeTeamId === undefined
      ? undefined
      : notExists(
          db
            .select({ id: organisationGroupMembers.id })
            .from(organisationGroupMembers)
            .innerJoin(teamGroups, eq(teamGroups.organisationGroupId, organisationGroupMembers.groupId))
            .where(
              and(
                eq(organisationGroupMembers.organisationMemberId, organisationMembers.id),
                eq(teamGroups.teamId, excludeTeamId),
              ),
            ),
        ),
  );

  const [pageRows, count] = await Promise.all([
    db
      .select({ id: organisationMembers.id })
      .from(organisationMembers)
      .innerJoin(users, eq(users.id, organisationMembers.userId))
      .where(whereClause)
      .orderBy(desc(organisationMembers.createdAt), desc(organisationMembers.id))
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
          columns: {
            id: true,
            organisationId: true,
            createdAt: true,
          },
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
              columns: {},
              with: {
                group: true,
              },
            },
          },
        });

  const membersById = new Map(members.map((member) => [member.id, member]));
  const data = memberIds.flatMap((id) => membersById.get(id) ?? []);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};

/**
 * A page of the organisation's members, for any member of it, each with their highest role and their groups.
 */
export const findOrganisationMembers = async (options: FindOrganisationMembersOptions) => {
  const organisationMembers = await findOrganisationMemberRows(options);

  return {
    ...organisationMembers,
    data: organisationMembers.data.map((organisationMember) => {
      const groups = organisationMember.organisationGroupMembers.map((group) => group.group);

      return {
        id: organisationMember.id,
        userId: organisationMember.user.id,
        email: organisationMember.user.email,
        name: organisationMember.user.name || '',
        createdAt: organisationMember.createdAt,
        currentOrganisationRole: getHighestOrganisationRoleInGroup(groups),
        avatarImageId: organisationMember.user.avatarImageId,
        groups,
      };
    }),
  };
};
