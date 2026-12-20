import crypto from 'node:crypto';
import { db } from '@graffiti/db';
import { passwordResetTokens, users } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { ONE_HOUR } from '../../constants/time';
import { logger } from '../../utils/logger';
import { sendForgotPassword } from '../auth/send-forgot-password';

export const forgotPassword = async ({ email }: { email: string }) => {
  const user = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
  });

  if (!user) {
    return;
  }

  const token = crypto.randomBytes(18).toString('hex');

  // Invalidate any prior reset tokens for this user before issuing a new one, so
  // only a single token is ever live at a time. We still always issue a fresh
  // token (and email) so the user can request a new link if a prior email never
  // arrived, while bounding the number of usable tokens to one.
  await db.transaction(async (tx) => {
    await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));

    await tx.insert(passwordResetTokens).values({
      token,
      expiry: new Date(Date.now() + ONE_HOUR),
      userId: user.id,
    });
  });

  await sendForgotPassword({
    userId: user.id,
  }).catch((error: unknown) => logger.error(error));
};
