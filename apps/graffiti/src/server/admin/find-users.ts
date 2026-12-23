import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";

export type FindUsersOptions = {
  query?: string;
  role?: TeamMemberRole;
  page?: number;
  perPage?: number;
};

export const findUsers = async ({ query, role, page = 1, perPage = 10 }: FindUsersOptions) => {
  const where = and(
    query ? or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`)) : undefined,
    role
      ? inArray(
          users.id,
          db
            .select({ id: teamMembers.userId })
            .from(teamMembers)
            .where(and(eq(teamMembers.role, role), isActiveMember(teamMembers))),
        )
      : undefined,
  );

  const [rows, count] = await Promise.all([
    db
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
        documentCount: sql<number>`(
          select count(*)::int
          from "Envelope"
          where "Envelope"."userId" = "user"."id"
            and "Envelope"."type" = ${EnvelopeType.DOCUMENT}
        )`,
        createdAt: users.createdAt,
        lastSignedIn: users.lastSignedIn,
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
