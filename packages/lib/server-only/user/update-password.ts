import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { passwordResetTokens, userSecurityAuditLogs, users } from '@graffiti/db/schema';
import { SALT_ROUNDS } from '@graffiti/lib/constants/auth';
import type { RequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { compare, hash } from '@node-rs/bcrypt';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobsClient } from '../../jobs/client';
import { validateTwoFactorAuthentication } from '../2fa/validate-2fa';

export type UpdatePasswordOptions = {
  userId: number;
  password: string;
  currentPassword: string;
  totpCode?: string;
  backupCode?: string;
  requestMetadata?: RequestMetadata;
};

/**
 * Update the password for a user who already has one.
 *
 * Requires the current password, and a valid TOTP or backup code if the user
 * has two factor authentication enabled.
 */
export const updatePassword = async ({
  userId,
  password,
  currentPassword,
  totpCode,
  backupCode,
  requestMetadata,
}: UpdatePasswordOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      password: true,
      twoFactorEnabled: true,
      twoFactorSecret: true,
      twoFactorBackupCodes: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (!user.password) {
    throw new AppError(AppErrorCode.NO_PASSWORD);
  }

  const isCurrentPasswordValid = await compare(currentPassword, user.password);
  if (!isCurrentPasswordValid) {
    throw new AppError(AppErrorCode.INCORRECT_PASSWORD);
  }

  if (user.twoFactorEnabled) {
    if (!totpCode && !backupCode) {
      throw new AppError(AppErrorCode.TWO_FACTOR_MISSING_CREDENTIALS, { statusCode: 400 });
    }

    const isTwoFactorValid = await validateTwoFactorAuthentication({ user, totpCode, backupCode });

    if (!isTwoFactorValid) {
      throw new AppError(AppErrorCode.INCORRECT_TWO_FACTOR_CODE, { statusCode: 401 });
    }
  }

  // Compare the new password with the old password
  const isSamePassword = await compare(password, user.password);
  if (isSamePassword) {
    throw new AppError(AppErrorCode.SAME_PASSWORD);
  }

  const hashedNewPassword = await hash(password, SALT_ROUNDS);

  const updatedUser = await db.transaction(async (tx) => {
    await tx.insert(userSecurityAuditLogs).values({
      userId,
      type: UserSecurityAuditLogType.PASSWORD_UPDATE,
      userAgent: requestMetadata?.userAgent,
      ipAddress: requestMetadata?.ipAddress,
    });

    await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));

    const [updated] = await tx
      .update(users)
      .set({
        password: hashedNewPassword,
      })
      .where(eq(users.id, userId))
      .returning();

    return updated;
  });

  // Notify the user so a change made from a hijacked session does not go unnoticed.
  await jobsClient.triggerJob({
    name: 'send.password.reset.success.email',
    payload: {
      userId,
      source: 'UPDATE',
    },
  });

  return updatedUser;
};
