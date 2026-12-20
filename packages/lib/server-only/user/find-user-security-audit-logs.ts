import { db } from '@graffiti/db';
import type { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { userSecurityAuditLogs } from '@graffiti/db/schema';
import type { UserSecurityAuditLog } from '@graffiti/db/types';
import { and, asc, count, desc, eq } from 'drizzle-orm';

import type { FindResultResponse } from '../../types/search-params';

export type FindUserSecurityAuditLogsOptions = {
  userId: number;
  type?: UserSecurityAuditLogType;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof Omit<UserSecurityAuditLog, 'id' | 'userId'>;
    direction: 'asc' | 'desc';
  };
};

export const findUserSecurityAuditLogs = async ({
  userId,
  type,
  page = 1,
  perPage = 10,
  orderBy,
}: FindUserSecurityAuditLogsOptions) => {
  const orderByColumn = orderBy?.column ?? 'createdAt';
  const orderByDirection = orderBy?.direction ?? 'desc';

  const whereClause = and(
    eq(userSecurityAuditLogs.userId, userId),
    type ? eq(userSecurityAuditLogs.type, type) : undefined,
  );

  const orderByFn = orderByDirection === 'asc' ? asc : desc;

  const [data, [{ total }]] = await Promise.all([
    db
      .select()
      .from(userSecurityAuditLogs)
      .where(whereClause)
      .orderBy(orderByFn(userSecurityAuditLogs[orderByColumn]))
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
