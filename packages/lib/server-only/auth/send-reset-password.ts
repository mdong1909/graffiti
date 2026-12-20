import { mailer } from '@documenso/email/mailer';
import { ResetPasswordTemplate } from '@documenso/email/templates/reset-password';
import { prisma } from '@documenso/prisma';
import { createElement } from 'react';
import { match } from 'ts-pattern';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../constants/app';
import type { TPasswordChangeSource } from '../../jobs/definitions/emails/send-password-reset-success-email';
import { env } from '../../utils/env';
import { renderEmail } from '../../utils/render-email';

export interface SendResetPasswordOptions {
  userId: number;
  source: TPasswordChangeSource;
}

export const sendResetPassword = async ({ userId, source }: SendResetPasswordOptions) => {
  const user = await prisma.user.findFirstOrThrow({
    where: {
      id: userId,
    },
  });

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
      name: env('NEXT_PRIVATE_SMTP_FROM_NAME') || 'Documenso',
      address: env('NEXT_PRIVATE_SMTP_FROM_ADDRESS') || 'noreply@documenso.com',
    },
    subject,
    html,
    text,
  });
};
