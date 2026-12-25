import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TeamMember } from "@graffiti/shared/records/rows.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, asc, desc, eq, getTableColumns, ilike, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

export type FindTeamMembersOptions = {
  userId: number;
  teamId: number;
  query?: string;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof TeamMember | "name";
    direction: "asc" | "desc";
  };
};

/**
 * A page of the team's members, for any member of it.
 */
export const findTeamMembers = async ({
  userId,
  teamId,
  query,
  page = 1,
  perPage = 10,
  orderBy,
}: FindTeamMembersOptions) => {
  const orderByColumn = orderBy?.column ?? "name";
  const orderByDirection = orderBy?.direction ?? "desc";

  const currentMember = await db.query.teamMembers.findFirst({
    where: and(
      eq(teamMembers.userId, userId),
      eq(teamMembers.teamId, teamId),
      isActiveMember(teamMembers),
    ),
    columns: {
      id: true,
    },
  });

  if (!currentMember) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const whereClause = and(
    eq(teamMembers.teamId, teamId),
    isActiveMember(teamMembers),
    query && query.length > 0
      ? or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`))
      : undefined,
  );

  const orderByColumnSql =
    orderByColumn === "name" ? users.name : getTableColumns(teamMembers)[orderByColumn];

  const [rows, count] = await Promise.all([
    db
      .select({
        id: teamMembers.id,
        userId: teamMembers.userId,
        createdAt: teamMembers.createdAt,
        role: teamMembers.role,
        isAdmin: teamMembers.isAdmin,
        email: users.email,
        name: users.name,
        avatarImageId: users.avatarImageId,
      })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(whereClause)
      .orderBy(
        orderByDirection === "asc" ? asc(orderByColumnSql) : desc(orderByColumnSql),
        asc(teamMembers.id),
      )
      .offset(Math.max(page - 1, 0) * perPage)
      .limit(perPage),
    db
      .select({ count: sql<string>`count(*)` })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(whereClause)
      .then(([row]) => Number(row.count)),
  ]);

  return {
    data: rows,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof rows>;
};
