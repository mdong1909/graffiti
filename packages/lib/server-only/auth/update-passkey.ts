import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { passkeys, userSecurityAuditLogs } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { RequestMetadata } from '../../universal/extract-request-metadata';

export interface UpdateAuthenticatorsOptions {
  userId: number;
  passkeyId: string;
  name: string;
  requestMetadata?: RequestMetadata;
}

export const updatePasskey = async ({ userId, passkeyId, name, requestMetadata }: UpdateAuthenticatorsOptions) => {
  const passkey = await db.query.passkeys.findFirst({
    where: and(eq(passkeys.id, passkeyId), eq(passkeys.userId, userId)),
  });

  if (!passkey) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (passkey.name === name) {
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(passkeys)
      .set({
        name,
        updatedAt: new Date(),
      })
      .where(and(eq(passkeys.id, passkeyId), eq(passkeys.userId, userId)));

    await tx.insert(userSecurityAuditLogs).values({
      userId,
      type: UserSecurityAuditLogType.PASSKEY_UPDATED,
      userAgent: requestMetadata?.userAgent,
      ipAddress: requestMetadata?.ipAddress,
    });
  });
};
