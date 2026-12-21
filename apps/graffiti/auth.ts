import { passkey } from '@better-auth/passkey';
import { sso } from '@better-auth/sso';
import { createAuthMiddleware } from 'better-auth/api';
import { admin, captcha, genericOAuth, twoFactor } from 'better-auth/plugins';
import { defineAuth } from 'void/auth';

import { assertSigninAllowed, createAuthPolicy, SESSION_LIFETIME_SECONDS } from './src/server/auth/policy';

// User IDs stay integers (plan X10): thousands of call sites type `userId: number`.
//
// Helpers that touch the database or `@graffiti/lib` load inside the hooks with `await import()`:
// the generated auth schema does not exist on a fresh clone, and `void prepare` evaluates this file
// to write it.
export default defineAuth(({ defaults, env }) => {
  const policy = createAuthPolicy((key) => {
    const value = env[key];

    // `env.ts` parses toggles into booleans; the policy compares their string form.
    if (typeof value === 'boolean') {
      return String(value);
    }

    return typeof value === 'string' ? value : undefined;
  });

  const appUrl = typeof env.APP_URL === 'string' && env.APP_URL.length > 0 ? env.APP_URL : undefined;
  const trustedKey = typeof env.AUTH_TRUSTED_KEY === 'string' ? env.AUTH_TRUSTED_KEY : undefined;

  const oidc = policy.oidc;

  return {
    ...defaults,
    appName: 'Graffiti',
    advanced: {
      ...defaults.advanced,
      database: {
        ...defaults.advanced?.database,
        generateId: 'serial',
      },
    },
    session: {
      expiresIn: SESSION_LIFETIME_SECONDS,
    },
    emailAndPassword: {
      ...defaults.emailAndPassword,
      enabled: true,
      disableSignUp: !policy.isSignupEnabled('email'),
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        const { sendResetPasswordEmail } = await import('@graffiti/lib/server-only/auth/send-reset-password-email');

        await sendResetPasswordEmail({ user, url });
      },
      onPasswordReset: async ({ user }) => {
        const { sendPasswordChangedEmail } = await import('@graffiti/lib/server-only/auth/send-password-changed-email');

        await sendPasswordChangedEmail({ userId: Number(user.id), source: 'RESET' });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        const { sendVerificationEmail } = await import('@graffiti/lib/server-only/auth/send-verification-email');

        await sendVerificationEmail({ user, url });
      },
    },
    socialProviders: {
      ...(policy.google
        ? {
            google: {
              ...policy.google,
              disableSignUp: !policy.isSignupEnabled('google'),
            },
          }
        : null),
      ...(policy.microsoft
        ? {
            microsoft: {
              ...policy.microsoft,
              tenantId: 'common',
              disableSignUp: !policy.isSignupEnabled('microsoft'),
            },
          }
        : null),
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: policy.trustedProviders,
      },
    },
    user: {
      additionalFields: {
        signature: {
          type: 'string',
          required: false,
          input: true,
        },
        avatarImageId: {
          type: 'string',
          required: false,
          input: false,
        },
        lastSignedIn: {
          type: 'date',
          required: false,
          input: false,
          defaultValue: () => new Date(),
        },
        source: {
          type: 'string',
          required: false,
          input: false,
        },
      },
    },
    plugins: [
      admin({
        defaultRole: 'user',
        adminRoles: ['admin'],
      }),
      twoFactor({
        issuer: 'Graffiti',
      }),
      passkey({
        rpID: appUrl ? new URL(appUrl).hostname : undefined,
        rpName: 'Graffiti',
        origin: appUrl ? new URL(appUrl).origin : undefined,
      }),
      sso({
        provisionUser: async ({ user, provider }) => {
          const [{ getTeamIdFromSsoProviderId }, { provisionTeamSsoUser }] = await Promise.all([
            import('@graffiti/lib/utils/team-authentication-portal'),
            import('./src/server/auth/team-sso'),
          ]);

          const teamId = getTeamIdFromSsoProviderId(provider.providerId);

          if (teamId === null) {
            return;
          }

          await provisionTeamSsoUser({
            userId: Number(user.id),
            teamId,
          });
        },
      }),
      ...(policy.turnstileSecretKey
        ? [
            captcha({
              provider: 'cloudflare-turnstile',
              secretKey: policy.turnstileSecretKey,
              endpoints: ['/sign-up/email', '/sign-in/email', '/request-password-reset'],
            }),
          ]
        : []),
      ...(oidc
        ? [
            genericOAuth({
              config: [
                {
                  providerId: 'oidc',
                  discoveryUrl: oidc.wellKnownUrl,
                  clientId: oidc.clientId,
                  clientSecret: oidc.clientSecret,
                  scopes: ['openid', 'email', 'profile'],
                  prompt: oidc.prompt,
                  disableSignUp: !policy.isSignupEnabled('oidc'),
                  mapProfileToUser: (profile) => ({
                    emailVerified: oidc.skipEmailVerification ? true : profile.emailVerified === true,
                  }),
                },
              ],
            }),
          ]
        : []),
    ],
    rateLimit: {
      storage: 'database',
      customRules: {
        '/**': (request, rule) =>
          trustedKey && request.headers.get('x-auth-trusted-key') === trustedKey ? false : rule,
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        assertSigninAllowed(policy, {
          path: ctx.path,
          providerId: readProviderId(ctx.body),
        });
      }),
      after: createAuthMiddleware(async (ctx) => {
        const { recordAuthEvent } = await import('./src/server/auth/hooks');

        await recordAuthEvent(ctx);
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => {
            const [{ assertSignupAllowed }, { assertTeamSsoEmailAllowed, assertTeamSsoSignupEnabled }] =
              await Promise.all([import('./src/server/auth/hooks'), import('./src/server/auth/team-sso')]);

            assertTeamSsoSignupEnabled(policy, ctx);
            await assertSignupAllowed(policy, user.email);
            await assertTeamSsoEmailAllowed(ctx, user.email);
          },
          after: async (user, ctx) => {
            const { onUserCreated } = await import('./src/server/auth/hooks');

            await onUserCreated(user, ctx);
          },
        },
      },
      session: {
        create: {
          // An existing account signing in again through team SSO creates no user, so the
          // portal's allowed domains are checked here as well.
          before: async (session, ctx) => {
            const { assertTeamSsoSessionAllowed } = await import('./src/server/auth/team-sso');

            await assertTeamSsoSessionAllowed(ctx, Number(session.userId));
          },
          after: async (session) => {
            const { onSessionCreated } = await import('./src/server/auth/hooks');

            await onSessionCreated(session);
          },
        },
      },
    },
  };
});

const readProviderId = (body: unknown) => {
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }

  if ('provider' in body && typeof body.provider === 'string') {
    return body.provider;
  }

  if ('providerId' in body && typeof body.providerId === 'string') {
    return body.providerId;
  }

  return undefined;
};
