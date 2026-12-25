import type { UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, asc, count, desc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { userSecurityAuditLogs } from "../../../db/schema/index";
import type { UserSecurityAuditLog } from "../../../db/types";

export type FindUserSecurityAuditLogsOptions = {
  userId: number;
  type?: UserSecurityAuditLogType;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof Omit<UserSecurityAuditLog, "id" | "userId">;
    direction: "asc" | "desc";
  };
};

export const findUserSecurityAuditLogs = async ({
  userId,
  type,
  page = 1,
  perPage = 10,
  orderBy,
}: FindUserSecurityAuditLogsOptions) => {
  const orderByColumn = orderBy?.column ?? "createdAt";
  const orderByDirection = orderBy?.direction ?? "desc";

  const whereClause = and(
    eq(userSecurityAuditLogs.userId, userId),
    type ? eq(userSecurityAuditLogs.type, type) : undefined,
  );

  const orderByFn = orderByDirection === "asc" ? asc : desc;

  const [data, [{ total }]] = await Promise.all([
    db
      .select()
      .from(userSecurityAuditLogs)
      .where(whereClause)
      // Events of the same moment would otherwise come in any order, and could repeat or go missing between pages.
      .orderBy(orderByFn(userSecurityAuditLogs[orderByColumn]), orderByFn(userSecurityAuditLogs.id))
      .limit(perPage)
      .offset(Math.max(page - 1, 0) * perPage),
    db
      .select({
        total: count(),
      })
      .from(userSecurityAuditLogs)
      .where(whereClause),
  ]);

  return {
    data,
    count: total,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(total / perPage),
  } satisfies FindResultResponse<typeof data>;
};
