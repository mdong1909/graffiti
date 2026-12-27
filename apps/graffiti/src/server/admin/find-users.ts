import type { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, exists, ilike, inArray, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";

export type FindUsersOptions = {
  query?: string;
  role?: EstateMemberRole;
  /** Only the admins. */
  isAdmin?: boolean;
  page?: number;
  perPage?: number;
};

export const findUsers = async ({
  query,
  role,
  isAdmin,
  page = 1,
  perPage = 10,
}: FindUsersOptions) => {
  const where = and(
    query ? or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`)) : undefined,
    role || isAdmin
      ? inArray(
          users.id,
          db
            .select({ id: estateMembers.userId })
            .from(estateMembers)
            .where(
              and(
                role ? eq(estateMembers.role, role) : undefined,
                isAdmin ? eq(estateMembers.isAdmin, true) : undefined,
                isActiveMember(estateMembers),
              ),
            ),
        )
      : undefined,
  );

  const count = await db.$count(users, where);
  const totalPages = Math.ceil(count / perPage);

  // A role change or a removal can empty the page someone is on, so past the end they get the last one.
  const currentPage = Math.max(Math.min(page, totalPages), 1);

  const data = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      // Null once the membership has ended.
      role: sql<EstateMemberRole | null>`(
          select "EstateMember"."role"
          from "EstateMember"
          where "EstateMember"."userId" = "user"."id"
            and "EstateMember"."endedAt" is null
          order by "EstateMember"."role"
          limit 1
        )`,
      isAdmin: sql<boolean>`exists (
          select 1
          from "EstateMember"
          where "EstateMember"."userId" = "user"."id"
            and "EstateMember"."endedAt" is null
            and "EstateMember"."isAdmin"
        )`,
      documentCount: sql<number>`(
          select count(*)::int
          from "Envelope"
          where "Envelope"."userId" = "user"."id"
        )`,
      createdAt: users.createdAt,
      lastSignedIn: users.lastSignedIn,
      whatsappNumber: users.whatsappNumber,
    })
    .from(users)
    .where(where)
    // Members first, by name, then those who have left.
    .orderBy(
      desc(
        exists(
          db
            .select({ id: estateMembers.id })
            .from(estateMembers)
            .where(and(eq(estateMembers.userId, users.id), isActiveMember(estateMembers))),
        ),
      ),
      sql`lower(${users.name})`,
      users.id,
    )
    .offset((currentPage - 1) * perPage)
    .limit(perPage);

  return {
    data,
    count,
    currentPage,
    perPage,
    totalPages,
  } satisfies FindResultResponse<typeof data>;
};
