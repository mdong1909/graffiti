import type { SQL } from 'drizzle-orm';
import { and, asc, desc, eq, exists, ilike, or, sql } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { organisationClaims, organisationMembers, organisations, users } from '@graffiti/db/schema';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';

import { adminProcedure } from '../trpc';
import {
  ZFindAdminOrganisationsRequestSchema,
  ZFindAdminOrganisationsResponseSchema,
} from './find-admin-organisations.types';

export const findAdminOrganisationsRoute = adminProcedure
  .input(ZFindAdminOrganisationsRequestSchema)
  .output(ZFindAdminOrganisationsResponseSchema)
  .query(async ({ input }) => {
    const { query, page, perPage, ownerUserId, memberUserId } = input;

    return await findAdminOrganisations({
      query,
      page,
      perPage,
      ownerUserId,
      memberUserId,
    });
  });

type FindAdminOrganisationsOptions = {
  query?: string;
  page?: number;
  perPage?: number;
  ownerUserId?: number;
  memberUserId?: number;
};

export const findAdminOrganisations = async ({
  query,
  page = 1,
  perPage = 10,
  ownerUserId,
  memberUserId,
}: FindAdminOrganisationsOptions) => {
  const buildWhere = (
    organisation: Pick<typeof organisations, 'id' | 'name' | 'url' | 'ownerUserId' | 'organisationClaimId'>,
  ) => {
    let queryFilter: SQL | undefined;

    if (query) {
      queryFilter = or(
        ilike(organisation.id, `%${query}%`),
        exists(
          db
            .select({ id: users.id })
            .from(users)
            .where(and(eq(users.id, organisation.ownerUserId), ilike(users.email, `%${query}%`))),
        ),
        ilike(organisation.name, `%${query}%`),
      );
    }

    if (query?.startsWith('claim:')) {
      queryFilter = exists(
        db
          .select({ id: organisationClaims.id })
          .from(organisationClaims)
          .where(
            and(
              eq(organisationClaims.id, organisation.organisationClaimId),
              ilike(organisationClaims.originalSubscriptionClaimId, `%${query.slice(6)}%`),
            ),
          ),
      );
    }

    if (query?.startsWith('org_')) {
      queryFilter = or(
        sql`lower(${organisation.id}) = lower(${query})`,
        sql`lower(${organisation.url}) = lower(${query})`,
      );
    }

    return and(
      queryFilter,
      ownerUserId ? eq(organisation.ownerUserId, ownerUserId) : undefined,
      memberUserId
        ? exists(
            db
              .select({ id: organisationMembers.id })
              .from(organisationMembers)
              .where(
                and(
                  eq(organisationMembers.organisationId, organisation.id),
                  eq(organisationMembers.userId, memberUserId),
                ),
              ),
          )
        : undefined,
    );
  };

  const [data, count] = await Promise.all([
    db.query.organisations.findMany({
      where: (organisation) => buildWhere(organisation),
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: query ? asc(organisations.name) : desc(organisations.createdAt),
      columns: {
        id: true,
        createdAt: true,
        updatedAt: true,
        name: true,
        url: true,
      },
      with: {
        owner: {
          columns: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    }),
    db.$count(organisations, buildWhere(organisations)),
  ]);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
