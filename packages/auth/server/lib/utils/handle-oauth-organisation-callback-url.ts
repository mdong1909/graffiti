import { db } from '@graffiti/db';
import { accounts, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { sendOrganisationAccountLinkConfirmationEmail } from '@graffiti/ee/server-only/lib/send-organisation-account-link-confirmation-email';
import { formatPath } from '@graffiti/lib/constants/app';
import { isDisposableEmail, isSignupEnabledForProvider } from '@graffiti/lib/constants/auth';
import { AppError } from '@graffiti/lib/errors/app-error';
import { getEmailBlocklistDomains } from '@graffiti/lib/server-only/site-settings/get-email-blocklist-domains';
import { onCreateUserHook } from '@graffiti/lib/server-only/user/create-user';
import { findUserByProvidedEmail } from '@graffiti/lib/server-only/user/find-user-by-provided-email';
import { UserAuthMethod } from '@graffiti/lib/types/user-auth-method';
import { formatOrganisationLoginUrl } from '@graffiti/lib/utils/organisation-authentication-portal';
import { and, eq } from 'drizzle-orm';
import type { Context } from 'hono';

import type { HonoAuthContext } from '../../types/context';

import { logger } from '@graffiti/lib/utils/logger';
import { AuthenticationErrorCode } from '../errors/error-codes';
import { onAuthorize } from './authorizer';
import { validateOauth } from './handle-oauth-callback-url';
import { getOrganisationAuthenticationPortalOptions } from './organisation-portal';

type HandleOAuthOrganisationCallbackUrlOptions = {
  c: Context<HonoAuthContext>;
  orgUrl: string;
};

export const handleOAuthOrganisationCallbackUrl = async (options: HandleOAuthOrganisationCallbackUrlOptions) => {
  const { c, orgUrl } = options;

  const { organisation, clientOptions } = await getOrganisationAuthenticationPortalOptions({
    type: 'url',
    organisationUrl: orgUrl,
  });

  const { email, name, sub, accessToken, accessTokenExpiresAt, idToken } = await validateOauth({
    c,
    clientOptions: {
      ...clientOptions,
      bypassEmailVerification: true, // Bypass for organisation OIDC because we manually verify the email.
    },
  });

  const allowedDomains = organisation.organisationAuthenticationPortal.allowedDomains;

  const isEmailDomainAllowed = allowedDomains.some((domain) =>
    email.toLowerCase().endsWith(`@${domain.toLowerCase()}`),
  );

  if (allowedDomains.length > 0 && !isEmailDomainAllowed) {
    throw new AppError(AuthenticationErrorCode.InvalidRequest, {
      message: 'Email domain not allowed',
    });
  }

  // Find the account if possible.
  const existingAccount = await db.query.accounts.findFirst({
    where: and(eq(accounts.provider, clientOptions.id), eq(accounts.providerAccountId, sub)),
  });

  // Directly log in user if account already exists.
  if (existingAccount) {
    await onAuthorize({ userId: existingAccount.userId }, c);

    return c.redirect(formatPath(`/o/${orgUrl}`), 302);
  }

  let userToLink = await findUserByProvidedEmail({ email });

  // Handle new user.
  if (!userToLink) {
    if (!isSignupEnabledForProvider('oidc')) {
      const errorUrl = new URL(formatOrganisationLoginUrl(orgUrl));

      errorUrl.searchParams.set('error', AuthenticationErrorCode.SignupDisabled);

      return c.redirect(errorUrl.toString(), 302);
    }

    // Reject disposable / throwaway email providers for new SSO users.
    const additionalBlockedDomains = await getEmailBlocklistDomains();

    if (isDisposableEmail(email, additionalBlockedDomains)) {
      const errorUrl = new URL(formatOrganisationLoginUrl(orgUrl));

      errorUrl.searchParams.set('error', AuthenticationErrorCode.SignupDisposableEmail);

      return c.redirect(errorUrl.toString(), 302);
    }

    const [createdUser] = await db
      .insert(users)
      .values({
        email: email.toLowerCase(),
        name,
        emailVerified: null, // Do not verify email.
      })
      .returning();

    userToLink = createdUser;

    await onCreateUserHook(userToLink, {
      skipPersonalOrganisation: !organisation.organisationAuthenticationPortal.allowPersonalOrganisations,
    }).catch((error: unknown) => {
      // Todo: (RR7) Add logging.
      logger.error(error);
    });

    const adminRuleEngine = new AdminRuleEngine({ requestMetadata: c.get('requestMetadata') });

    await adminRuleEngine.run({
      trigger: 'USER_SIGNED_UP',
      user: userToLink,
      signupMethod: UserAuthMethod.ORGANISATION_SSO,
    });
  }

  await sendOrganisationAccountLinkConfirmationEmail({
    type: userToLink.emailVerified ? 'link' : 'create',
    userId: userToLink.id,
    organisationId: organisation.id,
    organisationName: organisation.name,
    oauthConfig: {
      accessToken,
      idToken,
      providerAccountId: sub,
      expiresAt: Math.floor(accessTokenExpiresAt.getTime() / 1000),
    },
  });

  return c.redirect(`${formatOrganisationLoginUrl(orgUrl)}?action=verification-required`, 302);
};
