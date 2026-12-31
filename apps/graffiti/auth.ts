import { mcp } from "@better-auth/mcp";
import { passkey } from "@better-auth/passkey";
import { createAuthMiddleware } from "better-auth/api";
import { admin, captcha, genericOAuth, jwt, twoFactor } from "better-auth/plugins";
import { defineAuth } from "void/auth";

import { AI_READ_SCOPE, getAiResource } from "./src/server/ai-access/resource";
import { createAuthPolicy, SESSION_LIFETIME_SECONDS } from "./src/server/auth/policy";
import { hasTrustedKey } from "./src/server/trusted-key";

// The app keeps the admin plugin for its role and ban fields and switches accounts off itself. Left open, these
// endpoints would let an admin create or delete a person around the invite and membership rules.
const UNUSED_ADMIN_PATHS = [
  "/admin/ban-user",
  "/admin/create-user",
  "/admin/get-user",
  "/admin/has-permission",
  "/admin/impersonate-user",
  "/admin/list-user-sessions",
  "/admin/list-users",
  "/admin/remove-user",
  "/admin/revoke-user-session",
  "/admin/revoke-user-sessions",
  "/admin/set-role",
  "/admin/set-user-password",
  "/admin/stop-impersonating",
  "/admin/unban-user",
  "/admin/update-user",
];

// AI apps connect by registering themselves and asking a person, whose connections the app manages itself. A JWT for a
// session, made at `/token`, would be signed with the same key as an AI app's.
const UNUSED_OAUTH_PATHS = [
  "/oauth2/client/rotate-secret",
  "/oauth2/continue",
  "/oauth2/create-client",
  "/oauth2/delete-client",
  "/oauth2/delete-consent",
  "/oauth2/end-session",
  "/oauth2/get-client",
  "/oauth2/get-clients",
  "/oauth2/get-consent",
  "/oauth2/get-consents",
  "/oauth2/introspect",
  "/oauth2/public-client",
  "/oauth2/public-client-prelogin",
  "/oauth2/update-client",
  "/oauth2/update-consent",
  "/oauth2/userinfo",
  "/token",
];

// User IDs stay integers (plan X10): thousands of call sites type `userId: number`.
//
// Helpers that touch the database load inside the hooks with `await import()`:
// the generated auth schema does not exist on a fresh clone, and `void prepare` evaluates this file
// to write it.
export default defineAuth(({ defaults, env }) => {
  const policy = createAuthPolicy((key) => {
    const value = env[key];

    // `env.ts` parses toggles into booleans; the policy compares their string form.
    if (typeof value === "boolean") {
      return String(value);
    }

    return typeof value === "string" ? value : undefined;
  });

  const appUrl =
    typeof env.APP_URL === "string" && env.APP_URL.length > 0 ? env.APP_URL : undefined;
  const trustedKey = typeof env.AUTH_TRUSTED_KEY === "string" ? env.AUTH_TRUSTED_KEY : undefined;

  const oidc = policy.oidc;

  return {
    ...defaults,
    appName: "Graffiti",
    disabledPaths: [...UNUSED_ADMIN_PATHS, ...UNUSED_OAUTH_PATHS],
    advanced: {
      ...defaults.advanced,
      database: {
        ...defaults.advanced?.database,
        generateId: "serial",
      },
      // Better Auth reads `x-forwarded-for` unless told otherwise, and any client can send that.
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
    session: {
      expiresIn: SESSION_LIFETIME_SECONDS,
    },
    emailAndPassword: {
      ...defaults.emailAndPassword,
      enabled: true,
      // An account with a password is created from its invite (`src/server/team/register-from-invite.ts`).
      disableSignUp: true,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        const { sendResetPasswordEmail } =
          await import("@graffiti/server/auth/send-reset-password-email.ts");

        await sendResetPasswordEmail({ user, url });
      },
      onPasswordReset: async ({ user }, request) => {
        const { sendPasswordChangedEmail } =
          await import("~/server/auth/send-password-changed-email");

        const { recordPasswordReset } = await import("./src/server/auth/hooks");

        await recordPasswordReset(user, request?.headers);
        await sendPasswordChangedEmail({ userId: Number(user.id), source: "RESET" });
      },
    },
    emailVerification: {
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        const { sendVerificationEmail } =
          await import("@graffiti/server/auth/send-verification-email.ts");

        await sendVerificationEmail({ user, url });
      },
    },
    socialProviders: {
      ...(policy.google
        ? {
            google: policy.google,
          }
        : null),
      ...(policy.microsoft
        ? {
            microsoft: {
              ...policy.microsoft,
              tenantId: "common",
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
          type: "string",
          required: false,
          input: true,
        },
        avatarImageId: {
          type: "string",
          required: false,
          input: false,
        },
        lastSignedIn: {
          type: "date",
          required: false,
          input: false,
          defaultValue: () => new Date(),
        },
        source: {
          type: "string",
          required: false,
          input: false,
        },
        // Set when registering and by `viewer.updateProfile`, which check it. Never through Better Auth.
        whatsappNumber: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },
    plugins: [
      admin({
        defaultRole: "user",
        adminRoles: ["admin"],
      }),
      twoFactor({
        issuer: "Graffiti",
      }),
      jwt({
        disableSettingJwtHeader: true,
      }),
      mcp({
        resource: getAiResource(appUrl),
        loginPage: "/connect/sign-in",
        consentPage: "/connect",
        scopes: [AI_READ_SCOPE, "offline_access"],
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
        // A person's AI company registers its app from a few shared addresses.
        rateLimit: {
          register: { window: 60, max: 20 },
          token: { window: 60, max: 60 },
        },
      }),
      passkey({
        rpID: appUrl ? new URL(appUrl).hostname : undefined,
        rpName: "Graffiti",
        origin: appUrl ? new URL(appUrl).origin : undefined,
        // A passkey stands in for the password when a contract is signed, so the device must check who holds it.
        authenticatorSelection: {
          residentKey: "preferred",
          userVerification: "required",
        },
      }),
      ...(policy.turnstileSecretKey
        ? [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: policy.turnstileSecretKey,
              endpoints: ["/sign-in/email", "/request-password-reset"],
            }),
          ]
        : []),
      ...(oidc
        ? [
            genericOAuth({
              config: [
                {
                  providerId: "oidc",
                  discoveryUrl: oidc.wellKnownUrl,
                  clientId: oidc.clientId,
                  clientSecret: oidc.clientSecret,
                  scopes: ["openid", "email", "profile"],
                  prompt: oidc.prompt,
                  mapProfileToUser: (profile) => ({
                    emailVerified: oidc.skipEmailVerification
                      ? true
                      : profile.emailVerified === true,
                  }),
                },
              ],
            }),
          ]
        : []),
    ],
    rateLimit: {
      storage: "database",
      customRules: {
        "/**": (request, rule) => (hasTrustedKey(request.headers, trustedKey) ? false : rule),
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const { guardPasskeyRegistration, recordSignOut } = await import("./src/server/auth/hooks");
        const { guardAiConnection } = await import("./src/server/ai-access/guard-connection");

        await guardAiConnection(ctx);
        await guardPasskeyRegistration(ctx);
        await recordSignOut(ctx);
      }),
      after: createAuthMiddleware(async (ctx) => {
        const { recordAuthEvent } = await import("./src/server/auth/hooks");

        await recordAuthEvent(ctx);
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const { assertInvited } = await import("./src/server/auth/hooks");

            await assertInvited(user);
          },
          after: async (user) => {
            const { joinNewUser } = await import("./src/server/auth/hooks");

            await joinNewUser(user);
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const { assertMayStartSession } = await import("./src/server/auth/hooks");

            await assertMayStartSession(session);
          },
          after: async (session, ctx) => {
            const { onSessionCreated } = await import("./src/server/auth/hooks");

            await onSessionCreated(session, ctx);
          },
        },
      },
    },
  };
});
