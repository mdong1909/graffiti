import { UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { userSecurityAuditLogs } from "../../../db/schema/index";

/** When the person last changed or reset their password, or null when they never have. */
export const getPasswordChangedAt = async (userId: number): Promise<Date | null> => {
  const log = await db.query.userSecurityAuditLogs.findFirst({
    where: and(
      eq(userSecurityAuditLogs.userId, userId),
      inArray(userSecurityAuditLogs.type, [
        UserSecurityAuditLogType.PASSWORD_UPDATE,
        UserSecurityAuditLogType.PASSWORD_RESET,
      ]),
    ),
    orderBy: desc(userSecurityAuditLogs.createdAt),
    columns: {
      createdAt: true,
    },
  });

  return log?.createdAt ?? null;
};
