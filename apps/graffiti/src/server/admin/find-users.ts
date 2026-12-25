import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, exists, ilike, inArray, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";

export type FindUsersOptions = {
  query?: string;
  role?: TeamMemberRole;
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
            .select({ id: teamMembers.userId })
            .from(teamMembers)
            .where(
              and(
                role ? eq(teamMembers.role, role) : undefined,
                isAdmin ? eq(teamMembers.isAdmin, true) : undefined,
                isActiveMember(teamMembers),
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
      role: sql<TeamMemberRole | null>`(
          select "TeamMember"."role"
          from "TeamMember"
          where "TeamMember"."userId" = "user"."id"
            and "TeamMember"."endedAt" is null
          order by "TeamMember"."role"
          limit 1
        )`,
      isAdmin: sql<boolean>`exists (
          select 1
          from "TeamMember"
          where "TeamMember"."userId" = "user"."id"
            and "TeamMember"."endedAt" is null
            and "TeamMember"."isAdmin"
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
            .select({ id: teamMembers.id })
            .from(teamMembers)
            .where(and(eq(teamMembers.userId, users.id), isActiveMember(teamMembers))),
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
