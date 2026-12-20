import crypto from 'node:crypto';
import { db } from '@graffiti/db';
import { passwordResetTokens, users } from '@graffiti/db/schema';
import { mailer } from '@graffiti/email/mailer';
import { AdminUserCreatedTemplate } from '@graffiti/email/templates/admin-user-created';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';
import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { GRAFFITI_INTERNAL_EMAIL } from '../../../constants/email';
import { ONE_DAY } from '../../../constants/time';
import { AppError, AppErrorCode } from '../../../errors/app-error';
import { renderEmail } from '../../../utils/render-email';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendAdminUserCreatedEmailJobDefinition } from './send-admin-user-created-email';

/**
 * Send notification email for admin-created users with password reset link.
 *
 * Creates a password reset token and sends an email explaining:
 * - An administrator created their account
 * - They need to set their password
 * - Support contact if they didn't expect this
 */
export const run = async ({ payload, io }: { payload: TSendAdminUserCreatedEmailJobDefinition; io: JobRunIO }) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.userId),
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'User not found' });
  }

  const token = await io.runTask(`create-password-reset-token`, async () => {
    const [passwordResetToken] = await db
      .insert(passwordResetTokens)
      .values({
        token: crypto.randomBytes(18).toString('hex'),
        expiry: new Date(Date.now() + ONE_DAY),
        userId: user.id,
      })
      .returning({ token: passwordResetTokens.token });

    if (!passwordResetToken) {
      throw new Error('Failed to create password reset token');
    }

    return passwordResetToken.token;
  });

  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';
  const resetPasswordLink = `${assetBaseUrl}/reset-password/${token}`;

  const emailTemplate = createElement(AdminUserCreatedTemplate, {
    assetBaseUrl,
    resetPasswordLink,
  });

  const [html, text] = await Promise.all([renderEmail(emailTemplate), renderEmail(emailTemplate, { plainText: true })]);

  return mailer.sendMail({
    to: {
      address: user.email,
      name: user.name || '',
    },
    from: GRAFFITI_INTERNAL_EMAIL,
    subject: 'Welcome to Graffiti',
    html,
    text,
  });
};
