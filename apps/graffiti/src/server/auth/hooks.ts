import type { AuthContext, GenericEndpointContext, MiddlewareContext, MiddlewareOptions } from 'better-auth';
import { APIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';

import type { UserAuthMethod as UserAuthMethodValues } from '@graffiti/lib/types/user-auth-method';

import { isEmailDomainAllowed } from './policy';
import type { AuthPolicy } from './policy';

type AuthMiddlewareContext = MiddlewareContext<
  MiddlewareOptions,
  AuthContext & {
    returned?: unknown;
    responseHeaders?: Headers;
  }
>;

const SECURITY_EVENT_BY_PATH = {
  '/change-password': 'PASSWORD_UPDATE',
  '/reset-password': 'PASSWORD_RESET',
  '/two-factor/disable': 'AUTH_2FA_DISABLE',
  '/passkey/verify-registration': 'PASSKEY_CREATED',
  '/passkey/delete-passkey': 'PASSKEY_DELETED',
  '/passkey/update-passkey': 'PASSKEY_UPDATED',
  '/sign-out': 'SIGN_OUT',
  '/revoke-session': 'SESSION_REVOKED',
  '/revoke-sessions': 'SESSION_REVOKED',
  '/revoke-other-sessions': 'SESSION_REVOKED',
  '/unlink-account': 'ACCOUNT_SSO_UNLINK',
} as const;

type SecurityEventPath = keyof typeof SECURITY_EVENT_BY_PATH;

const isSecurityEventPath = (path: string): path is SecurityEventPath => path in SECURITY_EVENT_BY_PATH;

/**
 * Refuses an account the instance does not take: outside `ALLOWED_SIGNUP_DOMAINS`, on a
 * throwaway-mail domain, or one of the service accounts documents are parked on.
 */
export const assertSignupAllowed = async (policy: AuthPolicy, email: string) => {
  const [{ isDisposableEmail }, { getEmailBlocklistDomains }, serviceAccounts] = await Promise.all([
    import('@graffiti/lib/constants/auth'),
    import('@graffiti/lib/server-only/site-settings/get-email-blocklist-domains'),
    import('@graffiti/lib/server-only/user/service-accounts/deleted-account'),
  ]);

  const { legacyServiceAccountEmail } =
    await import('@graffiti/lib/server-only/user/service-accounts/legacy-service-account');

  const normalisedEmail = email.toLowerCase();

  if (!isEmailDomainAllowed(policy.allowedSignupDomains(), normalisedEmail)) {
    throw new APIError('BAD_REQUEST', {
      code: 'SIGNUP_DISABLED',
      message: 'Sign up is disabled',
    });
  }

  if (
    normalisedEmail === legacyServiceAccountEmail() ||
    normalisedEmail === serviceAccounts.deletedServiceAccountEmail()
  ) {
    throw new APIError('FORBIDDEN', {
      code: 'FORBIDDEN',
      message: 'Forbidden',
    });
  }

  if (isDisposableEmail(normalisedEmail, await getEmailBlocklistDomains())) {
    throw new APIError('BAD_REQUEST', {
      code: 'SIGNUP_DISPOSABLE_EMAIL',
      message: 'Disposable email addresses are not accepted',
    });
  }
};

type CreatedUser = {
  id: string;
  email: string;
  name: string;
};

/**
 * Runs after any account is created. An admin-created or SSO-provisioned user works inside the
 * organisation they were added to, so only a self-service sign-up gets a personal organisation.
 */
export const onUserCreated = async (user: CreatedUser, ctx: GenericEndpointContext | null) => {
  const [{ AdminRuleEngine }, { onCreateUserHook }, { UserAuthMethod }, { extractRequestMetadata }, { logger }] =
    await Promise.all([
      import('@graffiti/ee/server-only/admin-rules/admin-rule-engine'),
      import('@graffiti/lib/server-only/user/on-create-user'),
      import('@graffiti/lib/types/user-auth-method'),
      import('@graffiti/lib/universal/extract-request-metadata'),
      import('@graffiti/lib/utils/logger'),
    ]);

  const path = ctx?.path ?? '';
  const userId = Number(user.id);

  const isSelfService = !path.startsWith('/admin/') && !path.startsWith('/sso/');

  if (isSelfService) {
    await onCreateUserHook({ id: userId }).catch((error: unknown) => {
      logger.error(error);
    });
  }

  if (path.startsWith('/admin/')) {
    return;
  }

  const requestMetadata = ctx?.request ? extractRequestMetadata(ctx.request) : {};

  const adminRuleEngine = new AdminRuleEngine({ requestMetadata });

  await adminRuleEngine.run({
    trigger: 'USER_SIGNED_UP',
    user: { id: userId, email: user.email, name: user.name },
    signupMethod: getSignupMethod(path, UserAuthMethod),
  });
};

const getSignupMethod = (path: string, userAuthMethod: typeof UserAuthMethodValues) => {
  if (path.startsWith('/sso/')) {
    return userAuthMethod.ORGANISATION_SSO;
  }

  const provider = path.split('/').at(-1);

  if (provider === 'google') {
    return userAuthMethod.GOOGLE;
  }

  if (provider === 'microsoft') {
    return userAuthMethod.MICROSOFT;
  }

  if (provider === 'oidc') {
    return userAuthMethod.OIDC;
  }

  return userAuthMethod.PASSWORD;
};

type CreatedSession = {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export const onSessionCreated = async (session: CreatedSession) => {
  const [{ db }, { users }, { recordUserSecurityEvent }] = await Promise.all([
    import('@graffiti/db'),
    import('@graffiti/db/schema'),
    import('@graffiti/lib/server-only/user/record-user-security-event'),
  ]);

  const userId = Number(session.userId);

  await db
    .update(users)
    .set({
      lastSignedIn: new Date(),
    })
    .where(eq(users.id, userId));

  await recordUserSecurityEvent({
    userId,
    type: 'SIGN_IN',
    ipAddress: session.ipAddress,
    userAgent: session.userAgent,
  });
};

/**
 * The audit trail the settings page shows: password, 2FA, passkey and session changes, and failed
 * sign-ins. Only requests Better Auth answered with success are recorded, except the failed sign-in.
 */
export const recordAuthEvent = async (ctx: AuthMiddlewareContext) => {
  const { recordUserSecurityEvent } = await import('@graffiti/lib/server-only/user/record-user-security-event');
  const { extractRequestMetadata } = await import('@graffiti/lib/universal/extract-request-metadata');

  const didFail = ctx.context.returned instanceof APIError;

  const requestMetadata = ctx.request ? extractRequestMetadata(ctx.request) : {};

  if (ctx.path === '/sign-in/email' && didFail) {
    const userId = await findUserIdByEmail(ctx.body);

    if (userId) {
      await recordUserSecurityEvent({
        userId,
        type: 'SIGN_IN_FAIL',
        ...requestMetadata,
      });
    }

    return;
  }

  if (didFail) {
    return;
  }

  const sessionUserId = ctx.context.session?.user.id ?? ctx.context.newSession?.user.id;

  if (ctx.path === '/two-factor/verify-totp' && ctx.context.session && !ctx.context.session.user.twoFactorEnabled) {
    await recordUserSecurityEvent({
      userId: Number(ctx.context.session.user.id),
      type: 'AUTH_2FA_ENABLE',
      ...requestMetadata,
    });

    return;
  }

  if (!isSecurityEventPath(ctx.path) || !sessionUserId) {
    return;
  }

  await recordUserSecurityEvent({
    userId: Number(sessionUserId),
    type: SECURITY_EVENT_BY_PATH[ctx.path],
    ...requestMetadata,
  });

  // A reset sends its own email from `onPasswordReset`. A change made while signed in still alerts the
  // owner, in case it was not them.
  if (ctx.path === '/change-password') {
    const { sendPasswordChangedEmail } = await import('@graffiti/lib/server-only/auth/send-password-changed-email');

    await sendPasswordChangedEmail({
      userId: Number(sessionUserId),
      source: 'UPDATE',
    });
  }
};

const findUserIdByEmail = async (body: unknown) => {
  if (typeof body !== 'object' || body === null || !('email' in body) || typeof body.email !== 'string') {
    return undefined;
  }

  const [{ db }, { users }] = await Promise.all([import('@graffiti/db'), import('@graffiti/db/schema')]);

  const user = await db.query.users.findFirst({
    where: eq(users.email, body.email.toLowerCase()),
    columns: {
      id: true,
    },
  });

  return user?.id;
};
