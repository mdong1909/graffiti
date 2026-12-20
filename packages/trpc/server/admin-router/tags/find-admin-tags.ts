import { and, asc, desc, eq, exists, ilike, isNotNull, or } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminTags, organisations, users } from '@graffiti/db/schema';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';

import { adminProcedure } from '../../trpc';
import { ZFindAdminTagsRequestSchema, ZFindAdminTagsResponseSchema } from './find-admin-tags.types';

export const findAdminTagsRoute = adminProcedure
  .input(ZFindAdminTagsRequestSchema)
  .output(ZFindAdminTagsResponseSchema)
  .query(async ({ input }) => {
    const { query, type, subjectType, source, orderByColumn, orderByDirection, page = 1, perPage = 20 } = input;

    const buildWhere = (
      adminTag: Pick<
        typeof adminTags,
        'type' | 'userId' | 'organisationId' | 'createdByUserId' | 'adminRuleId' | 'description'
      >,
    ) =>
      and(
        type ? eq(adminTag.type, type) : undefined,
        subjectType === 'user' ? isNotNull(adminTag.userId) : undefined,
        subjectType === 'organisation' ? isNotNull(adminTag.organisationId) : undefined,
        source === 'admin' ? isNotNull(adminTag.createdByUserId) : undefined,
        source === 'rule' ? isNotNull(adminTag.adminRuleId) : undefined,
        query
          ? or(
              ilike(adminTag.description, `%${query}%`),
              exists(
                db
                  .select({ id: users.id })
                  .from(users)
                  .where(
                    and(
                      eq(users.id, adminTag.userId),
                      or(ilike(users.email, `%${query}%`), ilike(users.name, `%${query}%`)),
                    ),
                  ),
              ),
              exists(
                db
                  .select({ id: organisations.id })
                  .from(organisations)
                  .where(
                    and(
                      eq(organisations.id, adminTag.organisationId),
                      or(ilike(organisations.name, `%${query}%`), ilike(organisations.url, `%${query}%`)),
                    ),
                  ),
              ),
            )
          : undefined,
      );

    const direction = orderByDirection === 'asc' ? asc : desc;

    const [tags, count] = await Promise.all([
      db.query.adminTags.findMany({
        where: (adminTag) => buildWhere(adminTag),
        offset: Math.max(page - 1, 0) * perPage,
        limit: perPage,
        // Tags created together share a timestamp, so the id keeps pages from overlapping.
        orderBy: [direction(adminTags[orderByColumn]), direction(adminTags.id)],
        with: {
          user: {
            columns: {
              id: true,
              name: true,
              email: true,
            },
          },
          organisation: {
            columns: {
              id: true,
              name: true,
              url: true,
            },
          },
          createdByUser: {
            columns: {
              id: true,
              name: true,
              email: true,
            },
          },
          adminRule: {
            columns: {
              id: true,
              name: true,
            },
          },
        },
      }),
      db.$count(adminTags, buildWhere(adminTags)),
    ]);

    return {
      data: tags,
      count,
      currentPage: Math.max(page, 1),
      perPage,
      totalPages: Math.ceil(count / perPage),
    } satisfies FindResultResponse<typeof tags>;
  });
