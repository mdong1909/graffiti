import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { passwordResetTokens, userSecurityAuditLogs, users } from '@graffiti/db/schema';
import { compare, hash } from '@node-rs/bcrypt';
import { eq } from 'drizzle-orm';

import { SALT_ROUNDS } from '../../constants/auth';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobsClient } from '../../jobs/client';
import type { RequestMetadata } from '../../universal/extract-request-metadata';

export type ResetPasswordOptions = {
  token: string;
  password: string;
  requestMetadata?: RequestMetadata;
};

export const resetPassword = async ({ token, password, requestMetadata }: ResetPasswordOptions) => {
  if (!token) {
    throw new AppError('INVALID_TOKEN');
  }

  const foundToken = await db.query.passwordResetTokens.findFirst({
    where: eq(passwordResetTokens.token, token),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
          password: true,
        },
      },
    },
  });

  if (!foundToken) {
    throw new AppError('INVALID_TOKEN');
  }

  const now = new Date();

  if (now > foundToken.expiry) {
    throw new AppError(AppErrorCode.EXPIRED_CODE);
  }

  const isSamePassword = await compare(password, foundToken.user.password || '');

  if (isSamePassword) {
    throw new AppError(AppErrorCode.SAME_PASSWORD);
  }

  const hashedPassword = await hash(password, SALT_ROUNDS);

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        password: hashedPassword,
      })
      .where(eq(users.id, foundToken.userId));

    await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, foundToken.userId));

    await tx.insert(userSecurityAuditLogs).values({
      userId: foundToken.userId,
      type: UserSecurityAuditLogType.PASSWORD_RESET,
      userAgent: requestMetadata?.userAgent,
      ipAddress: requestMetadata?.ipAddress,
    });
  });

  await jobsClient.triggerJob({
    name: 'send.password.reset.success.email',
    payload: {
      userId: foundToken.userId,
      source: 'RESET',
    },
  });

  return {
    userId: foundToken.userId,
  };
};
