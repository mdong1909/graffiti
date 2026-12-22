import type { UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";

import { db } from "../../../db/client";
import { userSecurityAuditLogs } from "../../../db/schema/index";

type RecordUserSecurityEventOptions = {
  userId: number;
  type: UserSecurityAuditLogType;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export const recordUserSecurityEvent = async ({
  userId,
  type,
  ipAddress,
  userAgent,
}: RecordUserSecurityEventOptions) => {
  await db.insert(userSecurityAuditLogs).values({
    userId,
    type,
    ipAddress,
    userAgent,
  });
};
