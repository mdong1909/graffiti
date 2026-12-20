import { db } from '@graffiti/db';
import { passwordResetTokens, users, verificationTokens, webhooks } from '@graffiti/db/schema';
import { AppError } from '@graffiti/lib/errors/app-error';
import { eq } from 'drizzle-orm';
import { logger } from '../../utils/logger';

export type DisableUserOptions = {
  id: number;
};

export const disableUser = async ({ id }: DisableUserOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError('There was an error disabling the user');
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(users).set({ disabled: true }).where(eq(users.id, id));

      await tx.update(webhooks).set({ enabled: false }).where(eq(webhooks.userId, id));

      await tx.update(verificationTokens).set({ expires: new Date() }).where(eq(verificationTokens.userId, id));

      await tx.update(passwordResetTokens).set({ expiry: new Date() }).where(eq(passwordResetTokens.userId, id));
    });
  } catch (error) {
    logger.error({ err: error }, 'Error disabling user');
    throw error;
  }
};
