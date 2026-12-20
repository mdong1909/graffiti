import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { accounts, userSecurityAuditLogs } from '@graffiti/db/schema';
import { ORGANISATION_USER_ACCOUNT_TYPE } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { and, eq } from 'drizzle-orm';
import type { Context } from 'hono';

import type { HonoAuthContext } from '../../types/context';
import { getSession } from './get-session';

export const deleteAccountProvider = async (c: Context<HonoAuthContext>, accountId: string): Promise<void> => {
  const { user } = await getSession(c);

  const requestMeta = c.get('requestMetadata');

  await db.transaction(async (tx) => {
    const [deletedAccountProvider] = await tx
      .delete(accounts)
      .where(and(eq(accounts.id, accountId), eq(accounts.userId, user.id)))
      .returning({
        type: accounts.type,
      });

    if (!deletedAccountProvider) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Account not found',
      });
    }

    await tx.insert(userSecurityAuditLogs).values({
      userId: user.id,
      ipAddress: requestMeta.ipAddress,
      userAgent: requestMeta.userAgent,
      type:
        deletedAccountProvider.type === ORGANISATION_USER_ACCOUNT_TYPE
          ? UserSecurityAuditLogType.ORGANISATION_SSO_UNLINK
          : UserSecurityAuditLogType.ACCOUNT_SSO_UNLINK,
    });
  });
};
