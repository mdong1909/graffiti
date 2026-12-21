import { sendMail } from '@graffiti/email/mailer';
import { AdminUserCreatedTemplate } from '@graffiti/email/templates/admin-user-created';
import { ForgotPasswordTemplate } from '@graffiti/email/templates/forgot-password';
import { createElement } from 'react';

import { getAppUrl } from '../../constants/app';

/**
 * Better Auth's reset link carries the `callbackURL` the requester gave. An admin who creates an
 * account asks for the link with this marker, so the person gets the welcome email instead of the
 * "forgot your password" one.
 */
export const ADMIN_CREATED_ACCOUNT_REDIRECT = '/reset-password?welcome=1';

type SendResetPasswordEmailOptions = {
  user: {
    email: string;
    name: string;
  };
  url: string;
};

export const sendResetPasswordEmail = async ({ user, url }: SendResetPasswordEmailOptions) => {
  const assetBaseUrl = getAppUrl() || 'http://localhost:3000';

  const isWelcome = new URL(url).searchParams.get('callbackURL')?.includes('welcome=1') === true;

  const template = isWelcome
    ? createElement(AdminUserCreatedTemplate, { assetBaseUrl, resetPasswordLink: url })
    : createElement(ForgotPasswordTemplate, { assetBaseUrl, resetPasswordLink: url });

  await sendMail({
    to: {
      address: user.email,
      name: user.name,
    },
    subject: isWelcome ? 'Welcome to Graffiti' : 'Forgot Password?',
    react: template,
  });
};
