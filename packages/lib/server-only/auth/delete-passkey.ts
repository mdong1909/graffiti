import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { passkeys, userSecurityAuditLogs } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { RequestMetadata } from '../../universal/extract-request-metadata';

export interface DeletePasskeyOptions {
  userId: number;
  passkeyId: string;
  requestMetadata?: RequestMetadata;
}

export const deletePasskey = async ({ userId, passkeyId, requestMetadata }: DeletePasskeyOptions) => {
  const passkey = await db.query.passkeys.findFirst({
    where: and(eq(passkeys.id, passkeyId), eq(passkeys.userId, userId)),
    columns: {
      id: true,
    },
  });

  if (!passkey) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  await db.transaction(async (tx) => {
    await tx.delete(passkeys).where(and(eq(passkeys.id, passkeyId), eq(passkeys.userId, userId)));

    await tx.insert(userSecurityAuditLogs).values({
      userId,
      type: UserSecurityAuditLogType.PASSKEY_DELETED,
      userAgent: requestMetadata?.userAgent,
      ipAddress: requestMetadata?.ipAddress,
    });
  });
};
