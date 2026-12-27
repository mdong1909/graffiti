import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EstateMember } from "@graffiti/shared/records/rows.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, asc, desc, eq, getTableColumns, ilike, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

export type FindTeamMembersOptions = {
  userId: number;
  estateId: number;
  query?: string;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof EstateMember | "name";
    direction: "asc" | "desc";
  };
};

/**
 * A page of the team's members, for any member of it.
 */
export const findTeamMembers = async ({
  userId,
  estateId,
  query,
  page = 1,
  perPage = 10,
  orderBy,
}: FindTeamMembersOptions) => {
  const orderByColumn = orderBy?.column ?? "name";
  const orderByDirection = orderBy?.direction ?? "desc";

  const currentMember = await db.query.estateMembers.findFirst({
    where: and(
      eq(estateMembers.userId, userId),
      eq(estateMembers.estateId, estateId),
      isActiveMember(estateMembers),
    ),
    columns: {
      id: true,
    },
  });

  if (!currentMember) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const whereClause = and(
    eq(estateMembers.estateId, estateId),
    isActiveMember(estateMembers),
    query && query.length > 0
      ? or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`))
      : undefined,
  );

  const orderByColumnSql =
    orderByColumn === "name" ? users.name : getTableColumns(estateMembers)[orderByColumn];

  const [rows, count] = await Promise.all([
    db
      .select({
        id: estateMembers.id,
        userId: estateMembers.userId,
        createdAt: estateMembers.createdAt,
        role: estateMembers.role,
        isAdmin: estateMembers.isAdmin,
        email: users.email,
        name: users.name,
        avatarImageId: users.avatarImageId,
      })
      .from(estateMembers)
      .innerJoin(users, eq(users.id, estateMembers.userId))
      .where(whereClause)
      .orderBy(
        orderByDirection === "asc" ? asc(orderByColumnSql) : desc(orderByColumnSql),
        asc(estateMembers.id),
      )
      .offset(Math.max(page - 1, 0) * perPage)
      .limit(perPage),
    db
      .select({ count: sql<string>`count(*)` })
      .from(estateMembers)
      .innerJoin(users, eq(users.id, estateMembers.userId))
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
