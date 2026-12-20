import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { mailer } from '@graffiti/email/mailer';
import { ResetPasswordTemplate } from '@graffiti/email/templates/reset-password';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';
import { match } from 'ts-pattern';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../constants/app';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TPasswordChangeSource } from '../../jobs/definitions/emails/send-password-reset-success-email';
import { env } from '../../utils/env';
import { renderEmail } from '../../utils/render-email';

export interface SendResetPasswordOptions {
  userId: number;
  source: TPasswordChangeSource;
}

export const sendResetPassword = async ({ userId, source }: SendResetPasswordOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';

  const template = createElement(ResetPasswordTemplate, {
    assetBaseUrl,
    userEmail: user.email,
    userName: user.name || '',
    source,
  });

  const [html, text] = await Promise.all([renderEmail(template), renderEmail(template, { plainText: true })]);

  const subject = match(source)
    .with('RESET', () => 'Password Reset Success!')
    .with('UPDATE', () => 'Your password was changed')
    .exhaustive();

  return await mailer.sendMail({
    to: {
      address: user.email,
      name: user.name || '',
    },
    from: {
      name: env('NEXT_PRIVATE_SMTP_FROM_NAME') || 'Graffiti',
      address: env('NEXT_PRIVATE_SMTP_FROM_ADDRESS') || 'noreply@documenso.com',
    },
    subject,
    html,
    text,
  });
};
