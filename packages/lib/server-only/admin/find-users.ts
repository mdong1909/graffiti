import { and, desc, ilike, like, or, sql } from "drizzle-orm";

import { db } from "@graffiti/db";
import { EnvelopeType } from "@graffiti/db/enums";
import { users } from "@graffiti/db/schema";

import type { FindResultResponse } from "../../types/search-params";

export type FindUsersOptions = {
  query?: string;
  role?: string;
  page?: number;
  perPage?: number;
};

export const findUsers = async ({ query, role, page = 1, perPage = 10 }: FindUsersOptions) => {
  const where = and(
    query ? or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`)) : undefined,
    role ? like(users.role, `%${role}%`) : undefined,
  );

  const [rows, count] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        documentCount: sql<number>`(
          select count(*)::int
          from "Envelope"
          where "Envelope"."userId" = "user"."id"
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
};
