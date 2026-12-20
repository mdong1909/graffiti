import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { mailer } from '@graffiti/email/mailer';
import { ConfirmEmailTemplate } from '@graffiti/email/templates/confirm-email';
import { desc, eq } from 'drizzle-orm';
import { createElement } from 'react';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../constants/app';
import { GRAFFITI_INTERNAL_EMAIL, USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER } from '../../constants/email';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { renderEmail } from '../../utils/render-email';

export interface SendConfirmationEmailProps {
  userId: number;
}

export const sendConfirmationEmail = async ({ userId }: SendConfirmationEmailProps) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    with: {
      verificationTokens: {
        where: (tokens) => eq(tokens.identifier, USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER),
        orderBy: (tokens) => desc(tokens.createdAt),
        limit: 1,
      },
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const [verificationToken] = user.verificationTokens;

  if (!verificationToken?.token) {
    throw new Error('Verification token not found for the user');
  }

  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';
  const confirmationLink = `${assetBaseUrl}/verify-email/${verificationToken.token}`;

  const confirmationTemplate = createElement(ConfirmEmailTemplate, {
    assetBaseUrl,
    confirmationLink,
  });

  const [html, text] = await Promise.all([
    renderEmail(confirmationTemplate),
    renderEmail(confirmationTemplate, { plainText: true }),
  ]);

  return mailer.sendMail({
    to: {
      address: user.email,
      name: user.name || '',
    },
    from: GRAFFITI_INTERNAL_EMAIL,
    subject: 'Please confirm your email',
    html,
    text,
  });
};
