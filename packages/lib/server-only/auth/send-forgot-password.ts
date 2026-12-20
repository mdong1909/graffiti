import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { mailer } from '@graffiti/email/mailer';
import { ForgotPasswordTemplate } from '@graffiti/email/templates/forgot-password';
import { desc, eq } from 'drizzle-orm';
import { createElement } from 'react';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../constants/app';
import { env } from '../../utils/env';
import { renderEmail } from '../../utils/render-email';

export interface SendForgotPasswordOptions {
  userId: number;
}

export const sendForgotPassword = async ({ userId }: SendForgotPasswordOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    with: {
      passwordResetTokens: {
        orderBy: (tokens) => desc(tokens.createdAt),
        limit: 1,
      },
    },
  });

  if (!user) {
    throw new Error('User not found');
  }

  const token = user.passwordResetTokens[0]?.token;
  if (!token) {
    throw new Error('Password reset token not found for user');
  }
  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';
  const resetPasswordLink = `${assetBaseUrl}/reset-password/${token}`;

  const template = createElement(ForgotPasswordTemplate, {
    assetBaseUrl,
    resetPasswordLink,
  });

  const [html, text] = await Promise.all([renderEmail(template), renderEmail(template, { plainText: true })]);

  return await mailer.sendMail({
    to: {
      address: user.email,
      name: user.name || '',
    },
    from: {
      name: env('NEXT_PRIVATE_SMTP_FROM_NAME') || 'Graffiti',
      address: env('NEXT_PRIVATE_SMTP_FROM_ADDRESS') || 'noreply@documenso.com',
    },
    subject: 'Forgot Password?',
    html,
    text,
  });
};
