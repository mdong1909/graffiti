import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { userSecurityAuditLogs, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { eq } from 'drizzle-orm';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { ApiRequestMetadata } from '../../universal/extract-request-metadata';

export type UpdateProfileOptions = {
  userId: number;
  name: string;
  signature: string;
  requestMetadata?: ApiRequestMetadata;
};

export const updateProfile = async ({ userId, name, signature, requestMetadata }: UpdateProfileOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      twoFactorEnabled: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (user.name !== name) {
    const adminRuleEngine = new AdminRuleEngine({
      requestMetadata: requestMetadata?.requestMetadata,
      requestSource: requestMetadata?.source,
    });

    await adminRuleEngine.runAndAssert({
      trigger: 'USER_NAME_CHANGED',
      user,
      newName: name,
    });
  }

  await db.transaction(async (tx) => {
    await tx.insert(userSecurityAuditLogs).values({
      userId,
      type: UserSecurityAuditLogType.ACCOUNT_PROFILE_UPDATE,
      userAgent: requestMetadata?.requestMetadata.userAgent,
      ipAddress: requestMetadata?.requestMetadata.ipAddress,
    });

    await tx
      .update(users)
      .set({
        name,
        signature,
      })
      .where(eq(users.id, userId));
  });
};
