import { db } from '@graffiti/db';
import { organisationMembers, organisations, users } from '@graffiti/db/schema';
import { addUserToOrganisation } from '@graffiti/lib/server-only/organisation/accept-organisation-invitation';
import { createPersonalOrganisation } from '@graffiti/lib/server-only/organisation/create-organisation';
import { APIError } from 'better-auth/api';
import { and, eq, sql } from 'drizzle-orm';

import { isEmailDomainAllowed } from './policy';
import type { AuthPolicy } from './policy';

type SsoCallbackContext = {
  path: string;
  params?: Record<string, string | undefined>;
} | null;

/**
 * An organisation portal signs people in through its own identity provider, but a new account is
 * still a sign-up, so the instance's OIDC sign-up switches apply to it. Returning users create no
 * account and never reach this.
 */
export const assertOrganisationSsoSignupEnabled = (policy: AuthPolicy, ctx: SsoCallbackContext) => {
  if (!ctx?.path.startsWith('/sso/callback') || policy.isSignupEnabled('oidc')) {
    return;
  }

  throw new APIError('BAD_REQUEST', {
    code: 'SIGNUP_DISABLED',
    message: 'Sign up is disabled',
  });
};

/**
 * Refuses a person whose address is outside the organisation portal's allowed domains. It runs before
 * Better Auth creates the user and before it creates the session, so a refused person is left with
 * neither.
 */
export const assertOrganisationSsoEmailAllowed = async (ctx: SsoCallbackContext, email: string) => {
  if (!ctx?.path.startsWith('/sso/callback')) {
    return;
  }

  const providerId = ctx.params?.providerId;

  // The plugin also answers on a shared `/sso/callback`, which names the provider only in its state.
  // Graffiti registers `/sso/callback/:providerId` with every identity provider, so nothing
  // legitimate arrives there.
  if (!providerId) {
    throw new APIError('FORBIDDEN', {
      code: 'SSO_CALLBACK_NOT_ALLOWED',
      message: 'Sign in through your organisation page',
    });
  }

  const allowedDomains = await findOrganisationSsoAllowedDomains(providerId);

  if (!isEmailDomainAllowed(allowedDomains, email)) {
    throw new APIError('FORBIDDEN', {
      code: 'EMAIL_DOMAIN_NOT_ALLOWED',
      message: 'Your email domain is not allowed for this organisation',
    });
  }
};

export const assertOrganisationSsoSessionAllowed = async (ctx: SsoCallbackContext, userId: number) => {
  if (!ctx?.path.startsWith('/sso/callback')) {
    return;
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      email: true,
    },
  });

  if (!user) {
    throw new APIError('FORBIDDEN', {
      code: 'SSO_USER_NOT_FOUND',
      message: 'User not found',
    });
  }

  await assertOrganisationSsoEmailAllowed(ctx, user.email);
};

type ProvisionOrganisationSsoUserOptions = {
  userId: number;
  organisationId: string;
};

/**
 * Runs after a person's first sign-in through an organisation's SSO provider: it adds them to the
 * organisation and, when the portal allows it, gives them a personal organisation. `onUserCreated`
 * skips the personal organisation for these users, because only the portal setting decides it.
 */
export const provisionOrganisationSsoUser = async ({ userId, organisationId }: ProvisionOrganisationSsoUserOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisationId),
    with: {
      groups: true,
      organisationAuthenticationPortal: {
        columns: {
          allowPersonalOrganisations: true,
          defaultOrganisationRole: true,
        },
      },
    },
  });

  if (!organisation) {
    return;
  }

  const existingMember = await db.query.organisationMembers.findFirst({
    where: and(eq(organisationMembers.userId, userId), eq(organisationMembers.organisationId, organisationId)),
    columns: {
      id: true,
    },
  });

  if (!existingMember) {
    await addUserToOrganisation({
      userId,
      organisationId,
      organisationGroups: organisation.groups,
      organisationMemberRole: organisation.organisationAuthenticationPortal.defaultOrganisationRole,
    });
  }

  if (!organisation.organisationAuthenticationPortal.allowPersonalOrganisations) {
    return;
  }

  await createPersonalOrganisation({ userId }).catch(() => {
    // A returning user already has one.
  });
};

const findOrganisationSsoAllowedDomains = async (providerId: string) => {
  const { rows } = await db.execute<{ allowedDomains: Array<string> }>(sql`
    SELECT portal."allowedDomains"
    FROM "ssoProvider" provider
    JOIN "Organisation" organisation ON organisation."id" = provider."organizationId"
    JOIN "OrganisationAuthenticationPortal" portal ON portal."id" = organisation."organisationAuthenticationPortalId"
    WHERE provider."providerId" = ${providerId}
    LIMIT 1
  `);

  const allowedDomains = rows[0]?.allowedDomains;

  if (!allowedDomains) {
    throw new APIError('FORBIDDEN', {
      code: 'SSO_PROVIDER_NOT_FOUND',
      message: 'This organisation has no SSO provider',
    });
  }

  return allowedDomains.map((domain) => domain.toLowerCase());
};
