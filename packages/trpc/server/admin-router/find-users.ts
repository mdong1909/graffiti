import { and, arrayContains, desc, ilike, or, sql } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { users } from '@graffiti/db/schema';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';

import { adminProcedure } from '../trpc';
import { ZFindUsersRequestSchema, ZFindUsersResponseSchema } from './find-users.types';

export const findUsersRoute = adminProcedure
  .input(ZFindUsersRequestSchema)
  .output(ZFindUsersResponseSchema)
  .query(async ({ input }) => {
    const { query, role, page = 1, perPage = 10 } = input;

    const where = and(
      query ? or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`)) : undefined,
      role ? arrayContains(users.roles, [role]) : undefined,
    );

    const [rows, count] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          roles: users.roles,
          documentCount: sql<number>`(
            select count(*)::int
            from "Envelope"
            where "Envelope"."userId" = "User"."id"
              and "Envelope"."type" = ${EnvelopeType.DOCUMENT}
          )`,
        })
        .from(users)
        .where(where)
        .orderBy(desc(users.id))
        .offset(Math.max(page - 1, 0) * perPage)
        .limit(perPage),
      db.$count(users, where),
    ]);

    const data = rows;

    return {
      data,
      count,
      currentPage: Math.max(page, 1),
      perPage,
      totalPages: Math.ceil(count / perPage),
    } satisfies FindResultResponse<typeof data>;
  });
