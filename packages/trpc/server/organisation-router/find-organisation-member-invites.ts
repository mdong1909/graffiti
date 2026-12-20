import { db } from '@graffiti/db';
import type { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { and, desc, eq, ilike } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZFindOrganisationMemberInvitesRequestSchema,
  ZFindOrganisationMemberInvitesResponseSchema,
} from './find-organisation-member-invites.types';

export const findOrganisationMemberInvitesRoute = authenticatedProcedure
  //   .meta(getOrganisationMemberInvitesMeta)
  .input(ZFindOrganisationMemberInvitesRequestSchema)
  .output(ZFindOrganisationMemberInvitesResponseSchema)
  .query(async ({ input, ctx }) => {
    const { organisationId, query, page, perPage, status } = input;
    const { user } = ctx;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

    return await findOrganisationMemberInvites({
      userId: user.id,
      organisationId,
      query,
      page,
      perPage,
      status,
    });
  });

type FindOrganisationMemberInvitesOptions = {
  userId: number;
  organisationId: string;
  query?: string;
  page?: number;
  perPage?: number;
  status?: OrganisationMemberInviteStatus;
};

export const findOrganisationMemberInvites = async ({
  userId,
  organisationId,
  query,
  page = 1,
  perPage = 10,
  status,
}: FindOrganisationMemberInvitesOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const whereClause = and(
    eq(organisationMemberInvites.organisationId, organisation.id),
    status === undefined ? undefined : eq(organisationMemberInvites.status, status),
    query ? ilike(organisationMemberInvites.email, `%${query}%`) : undefined,
  );

  const [data, count] = await Promise.all([
    db.query.organisationMemberInvites.findMany({
      where: whereClause,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: [desc(organisationMemberInvites.createdAt), desc(organisationMemberInvites.id)],
      // Exclude token attribute.
      columns: {
        id: true,
        organisationId: true,
        email: true,
        createdAt: true,
        organisationRole: true,
        status: true,
      },
    }),
    db.$count(organisationMemberInvites, whereClause),
  ]);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
