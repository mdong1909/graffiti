import { db } from '@graffiti/db';
import { passwordResetTokens } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';

export interface GetUserByResetTokenOptions {
  token: string;
}

export const getUserByResetToken = async ({ token }: GetUserByResetTokenOptions) => {
  const result = await db.query.passwordResetTokens.findFirst({
    where: eq(passwordResetTokens.token, token),
    with: {
      user: true,
    },
  });

  if (!result || !result.user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return result.user;
};
