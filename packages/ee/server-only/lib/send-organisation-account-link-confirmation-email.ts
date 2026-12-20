import crypto from 'node:crypto';
import { db } from '@graffiti/db';
import { verificationTokens } from '@graffiti/db/schema';
import { mailer } from '@graffiti/email/mailer';
import { OrganisationAccountLinkConfirmationTemplate } from '@graffiti/email/templates/organisation-account-link-confirmation';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { GRAFFITI_INTERNAL_EMAIL } from '@graffiti/lib/constants/email';
import { ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import type { TOrganisationAccountLinkMetadata } from '@graffiti/lib/types/organisation';
import { renderEmail } from '@graffiti/lib/utils/render-email';
import { desc, eq } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { createElement } from 'react';

export type SendOrganisationAccountLinkConfirmationEmailProps = TOrganisationAccountLinkMetadata & {
  organisationName: string;
};

export const sendOrganisationAccountLinkConfirmationEmail = async ({
  type,
  userId,
  organisationId,
  organisationName,
  oauthConfig,
}: SendOrganisationAccountLinkConfirmationEmailProps) => {
  const user = await db.query.users.findFirst({
    where: (user) => eq(user.id, userId),
    with: {
      verificationTokens: {
        where: eq(verificationTokens.identifier, ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER),
        orderBy: desc(verificationTokens.createdAt),
        limit: 1,
      },
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found',
    });
  }

  const [previousVerificationToken] = user.verificationTokens;

  // If we've sent a token in the last 5 minutes, don't send another one
  if (
    previousVerificationToken?.createdAt &&
    DateTime.fromJSDate(previousVerificationToken.createdAt).diffNow('minutes').minutes > -5
  ) {
    return;
  }

  const token = crypto.randomBytes(20).toString('hex');

  const [createdToken] = await db
    .insert(verificationTokens)
    .values({
      identifier: ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER,
      token,
      expires: DateTime.now().plus({ minutes: 30 }).toJSDate(),
      metadata: {
        type,
        userId,
        organisationId,
        oauthConfig,
      } satisfies TOrganisationAccountLinkMetadata,
      userId,
    })
    .returning();

  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';
  const confirmationLink = `${assetBaseUrl}/organisation/sso/confirmation/${createdToken.token}`;

  const confirmationTemplate = createElement(OrganisationAccountLinkConfirmationTemplate, {
    type,
    assetBaseUrl,
    confirmationLink,
    organisationName,
  });

  const [html, text] = await Promise.all([
    renderEmail(confirmationTemplate),
    renderEmail(confirmationTemplate, { plainText: true }),
  ]);

  // Deliberately uses the global Graffiti mailer + internal sender (not the
  // organisation's configured email transport) so auth/SSO confirmation mail is
  // always sent from trusted, controlled infrastructure. Routing it through the
  // organisation's own (potentially misconfigured) transport could block
  // account linking and lock users out of their own SSO setup.
  return mailer.sendMail({
    to: {
      address: user.email,
      name: user.name || '',
    },
    from: GRAFFITI_INTERNAL_EMAIL,
    subject: type === 'create' ? 'Account creation request' : 'Account linking request',
    html,
    text,
  });
};
