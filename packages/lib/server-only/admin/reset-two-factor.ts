import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { twoFactors, users } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';

export type ResetTwoFactorOptions = {
  userId: number;
};

export const resetTwoFactor = async ({ userId }: ResetTwoFactorOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'User not found' });
  }

  await db.transaction(async (tx) => {
    await tx.delete(twoFactors).where(eq(twoFactors.userId, user.id));

    await tx
      .update(users)
      .set({
        twoFactorEnabled: false,
      })
      .where(eq(users.id, user.id));
  });
};
