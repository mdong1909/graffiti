import { db } from '@graffiti/db';
import type { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { userSecurityAuditLogs } from '@graffiti/db/schema';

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
