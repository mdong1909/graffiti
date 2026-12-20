import { db } from '@graffiti/db';
import type { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import { organisationGroups, teamGroups } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { and, asc, desc, eq, ilike, inArray, notInArray } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZFindOrganisationGroupsRequestSchema,
  ZFindOrganisationGroupsResponseSchema,
} from './find-organisation-groups.types';

export const findOrganisationGroupsRoute = authenticatedProcedure
  .input(ZFindOrganisationGroupsRequestSchema)
  .output(ZFindOrganisationGroupsResponseSchema)
  .query(async ({ input, ctx }) => {
    const { organisationId, types, query, page, perPage, organisationGroupId, organisationRoles, excludeTeamId } =
      input;
    const { user } = ctx;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

    return await findOrganisationGroups({
      userId: user.id,
      organisationId,
      organisationGroupId,
      organisationRoles,
      types,
      query,
      page,
      perPage,
      excludeTeamId,
    });
  });

type FindOrganisationGroupsOptions = {
  userId: number;
  organisationId: string;
  organisationGroupId?: string;
  organisationRoles?: Array<OrganisationMemberRole>;
  types?: Array<OrganisationGroupType>;
  query?: string;
  page?: number;
  perPage?: number;
  excludeTeamId?: number;
};

export const findOrganisationGroups = async ({
  userId,
  organisationId,
  organisationGroupId,
  organisationRoles = [],
  types = [],
  query,
  page = 1,
  perPage = 10,
  excludeTeamId,
}: FindOrganisationGroupsOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) => buildOrganisationAccessCondition(organisation, { organisationId, userId }),
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const buildWhereClause = (
    group: Pick<typeof organisationGroups, 'id' | 'name' | 'type' | 'organisationId' | 'organisationRole'>,
  ) =>
    and(
      eq(group.organisationId, organisation.id),
      types.length > 0 ? inArray(group.type, types) : undefined,
      organisationRoles.length > 0 ? inArray(group.organisationRole, organisationRoles) : undefined,
      organisationGroupId === undefined ? undefined : eq(group.id, organisationGroupId),
      query ? ilike(group.name, `%${query}%`) : undefined,
      // Exclude organisation groups that already have a team-group entry pointing
      // at the given team — i.e. they're already attached.
      excludeTeamId === undefined
        ? undefined
        : notInArray(
            group.id,
            db
              .select({ id: teamGroups.organisationGroupId })
              .from(teamGroups)
              .where(eq(teamGroups.teamId, excludeTeamId)),
          ),
    );

  const [data, count] = await Promise.all([
    db.query.organisationGroups.findMany({
      where: (group) => buildWhereClause(group),
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: [desc(organisationGroups.name), asc(organisationGroups.id)],
      columns: {
        id: true,
        name: true,
        type: true,
        organisationId: true,
        organisationRole: true,
      },
      with: {
        teamGroups: {
          columns: {
            id: true,
            teamId: true,
            teamRole: true,
          },
          with: {
            team: {
              columns: {
                id: true,
                name: true,
              },
            },
          },
        },
        organisationGroupMembers: {
          columns: {},
          with: {
            organisationMember: {
              columns: {
                id: true,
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
              },
            },
          },
        },
      },
    }),
    db.$count(organisationGroups, buildWhereClause(organisationGroups)),
  ]);

  const mappedData = data.map((group) => ({
    ...group,
    teams: group.teamGroups.map((teamGroup) => ({
      id: teamGroup.team.id,
      name: teamGroup.team.name,
      teamGroupId: teamGroup.id,
      teamRole: teamGroup.teamRole,
    })),
    members: group.organisationGroupMembers.map(({ organisationMember }) => ({
      id: organisationMember.id,
      userId: organisationMember.user.id,
      name: organisationMember.user.name || '',
      email: organisationMember.user.email,
      avatarImageId: organisationMember.user.avatarImageId,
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
