import { db } from '@graffiti/db';
import type { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { and, desc, eq, ilike } from 'drizzle-orm';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { FindResultResponse } from '../../types/search-params';
import { buildOrganisationAccessCondition } from './organisation-access';

type FindOrganisationMemberInvitesOptions = {
  userId: number;
  organisationId: string;
  query?: string;
  page?: number;
  perPage?: number;
  status?: OrganisationMemberInviteStatus;
};

/**
 * A page of the organisation's member invites, without their tokens, for its managers.
 */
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
