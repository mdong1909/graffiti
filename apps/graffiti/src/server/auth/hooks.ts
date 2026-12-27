import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";
import type { AuthContext, MiddlewareContext, MiddlewareOptions } from "better-auth";
import { APIError, getSessionFromCtx } from "better-auth/api";
import { eq } from "drizzle-orm";

type AuthMiddlewareContext = MiddlewareContext<
  MiddlewareOptions,
  AuthContext & {
    returned?: unknown;
    responseHeaders?: Headers;
  }
>;

const SECURITY_EVENT_BY_PATH = {
  "/change-password": "PASSWORD_UPDATE",
  "/two-factor/disable": "AUTH_2FA_DISABLE",
  "/passkey/verify-registration": "PASSKEY_CREATED",
  "/passkey/delete-passkey": "PASSKEY_DELETED",
  "/passkey/update-passkey": "PASSKEY_UPDATED",
  "/revoke-session": "SESSION_REVOKED",
  "/revoke-sessions": "SESSION_REVOKED",
  "/revoke-other-sessions": "SESSION_REVOKED",
  "/unlink-account": "ACCOUNT_SSO_UNLINK",
} as const;

type SecurityEventPath = keyof typeof SECURITY_EVENT_BY_PATH;

const isSecurityEventPath = (path: string): path is SecurityEventPath =>
  path in SECURITY_EVENT_BY_PATH;

type NewUser = {
  email: string;
  emailVerified: boolean;
};

/**
 * Refuses every account Better Auth would create, whatever the login method, unless someone invited exactly that
 * email and the login method proved it. Password accounts are not created here but by `registerFromInvite`.
 */
export const assertInvited = async ({ email, emailVerified }: NewUser) => {
  if (!emailVerified) {
    throw new APIError("FORBIDDEN", {
      code: "SIGNUP_UNVERIFIED_EMAIL",
      message: "The sign-in provider has not verified this email",
    });
  }

  const [{ hasPendingInvite }, { isBlockedEmail }] = await Promise.all([
    import("../team/join-by-pending-invite"),
    import("../user/is-blocked-email"),
  ]);

  if (!(await hasPendingInvite({ email }))) {
    throw createInviteRequiredError();
  }

  if (await isBlockedEmail(email)) {
    throw new APIError("BAD_REQUEST", {
      code: "SIGNUP_DISPOSABLE_EMAIL",
      message: "Disposable email addresses are not accepted",
    });
  }
};

type CreatedUser = {
  id: string;
  email: string;
};

/**
 * Makes a new user a member through their invite. Better Auth has committed the user by now, so when the invite has
 * gone in between, the user is deleted again rather than left without a membership.
 */
export const joinNewUser = async (user: CreatedUser) => {
  const [{ db }, { users }, { joinByPendingInvite }] = await Promise.all([
    import("../../../db/client"),
    import("../../../db/schema/index"),
    import("../team/join-by-pending-invite"),
  ]);

  const userId = Number(user.id);

  const hasJoined = await joinByPendingInvite({
    userId,
    verifiedEmail: user.email,
  }).catch(async (error: unknown) => {
    await db.delete(users).where(eq(users.id, userId));

    throw error;
  });

  if (!hasJoined) {
    await db.delete(users).where(eq(users.id, userId));

    throw createInviteRequiredError();
  }
};

/**
 * Refuses a session to anyone who is not a member. Someone whose account was created but not joined, because the
 * request died in between, joins here instead.
 */
export const assertMayStartSession = async ({ userId }: { userId: string }) => {
  const [{ db }, { estateMembers, users }, { isActiveMember }, { joinByPendingInvite }] =
    await Promise.all([
      import("../../../db/client"),
      import("../../../db/schema/index"),
      import("../team/active-member"),
      import("../team/join-by-pending-invite"),
    ]);

  const user = await db.query.users.findFirst({
    where: eq(users.id, Number(userId)),
    columns: {
      id: true,
      email: true,
      emailVerified: true,
      banned: true,
    },
    with: {
      estateMembers: {
        where: isActiveMember(estateMembers),
        columns: {
          id: true,
        },
        limit: 1,
      },
    },
  });

  // The admin plugin refuses a switched-off account itself, with the code the sign-in form knows.
  if (!user || user.banned || user.estateMembers.length > 0) {
    return;
  }

  const hasJoined =
    user.emailVerified &&
    (await joinByPendingInvite({
      userId: user.id,
      verifiedEmail: user.email,
    }));

  if (!hasJoined) {
    throw createInviteRequiredError();
  }
};

const createInviteRequiredError = () =>
  new APIError("FORBIDDEN", {
    code: "INVITE_REQUIRED",
    message: "An invite is needed to use this app",
  });

/**
 * The address comes from the request, not from Better Auth's session: that one is shortened to its network for IPv6.
 */
export const onSessionCreated = async (
  session: { id: string; userId: string },
  ctx: SessionCreationContext | null | undefined,
) => {
  const [{ db }, { users }] = await Promise.all([
    import("../../../db/client"),
    import("../../../db/schema/index"),
  ]);

  const userId = Number(session.userId);

  await db
    .update(users)
    .set({
      lastSignedIn: new Date(),
    })
    .where(eq(users.id, userId));

  await recordSecurityEvent({
    userId,
    type: "SIGN_IN",
    headers: ctx?.headers,
  });

  const method = getSignInMethod(ctx);

  if (method) {
    const { recordSignIn } = await import("./identity-confirmation");

    await recordSignIn({
      userId,
      sessionId: Number(session.id),
      method,
    });
  }
};

type SessionCreationContext = {
  path?: string;
  headers?: Headers;
  context: { session: unknown };
};

const SIGN_IN_METHOD_BY_PATH = new Map<string, "PASSWORD" | "PASSKEY">([
  ["/sign-in/email", "PASSWORD"],
  // Only someone who has just given their password is asked for a second step.
  ["/two-factor/verify-totp", "PASSWORD"],
  ["/two-factor/verify-otp", "PASSWORD"],
  ["/two-factor/verify-backup-code", "PASSWORD"],
  ["/passkey/verify-authentication", "PASSKEY"],
]);

/**
 * How the person proved who they are to open this session: null for a provider, a link in an email, or a session that
 * replaces one already open, as turning on two-factor does.
 */
const getSignInMethod = (ctx: SessionCreationContext | null | undefined) =>
  ctx?.path && !ctx.context.session ? (SIGN_IN_METHOD_BY_PATH.get(ctx.path) ?? null) : null;

/**
 * Adding a passkey takes more than an open session: the owner has to have proved who they are at this session first
 * (`passkeyProof.confirm`). Otherwise whoever finds a signed-in browser could add a passkey of their own and sign
 * contracts with it. One proof adds one passkey.
 */
export const guardPasskeyRegistration = async (
  ctx: Parameters<typeof getSessionFromCtx>[0] & { path?: string },
) => {
  const isAskingForOptions = ctx.path === "/passkey/generate-register-options";
  const isRegistering = ctx.path === "/passkey/verify-registration";

  if (!isAskingForOptions && !isRegistering) {
    return;
  }

  const session = await getSessionFromCtx(ctx);

  // The endpoint itself refuses a signed-out caller.
  if (!session) {
    return;
  }

  const [{ db }, { IdentityConfirmationPurpose }, { hasConfirmation, spendConfirmation }] =
    await Promise.all([
      import("../../../db/client"),
      import("@graffiti/shared/records/enums.ts"),
      import("./identity-confirmation"),
    ]);

  const subject = {
    purpose: IdentityConfirmationPurpose.ADD_PASSKEY,
    userId: Number(session.user.id),
    sessionId: Number(session.session.id),
  };

  const isConfirmed = isRegistering
    ? await spendConfirmation(db, { subject }).then(
        () => true,
        (error: unknown) => {
          if (AppError.parseError(error).code === "CONFIRMATION_REQUIRED") {
            return false;
          }

          throw error;
        },
      )
    : await hasConfirmation(subject);

  if (!isConfirmed) {
    throw new APIError("FORBIDDEN", {
      code: "CONFIRMATION_REQUIRED",
      message: "Confirm who you are to add a passkey",
    });
  }
};

/**
 * Records a sign-out before it happens: Better Auth looks up no session for it, and afterwards there is none to ask
 * whose it was.
 */
export const recordSignOut = async (
  ctx: Parameters<typeof getSessionFromCtx>[0] & { path?: string },
) => {
  if (ctx.path !== "/sign-out") {
    return;
  }

  const session = await getSessionFromCtx(ctx, {
    disableCookieCache: true,
    disableRefresh: true,
  });

  if (!session) {
    return;
  }

  await recordSecurityEvent({
    userId: Number(session.user.id),
    type: "SIGN_OUT",
    headers: ctx.headers,
  });
};

/** A password reset has no session either, so Better Auth's callback, which names the person, records it. */
export const recordPasswordReset = async (user: { id: string }, headers: Headers | undefined) => {
  await recordSecurityEvent({
    userId: Number(user.id),
    type: "PASSWORD_RESET",
    headers,
  });
};

type SecurityEvent = {
  userId: number;
  type: UserSecurityAuditLogType;
  headers: Headers | undefined;
};

const recordSecurityEvent = async ({ userId, type, headers }: SecurityEvent) => {
  const [{ recordUserSecurityEvent }, { extractRequestMetadata }] = await Promise.all([
    import("../user/record-user-security-event"),
    import("@graffiti/shared/extract-request-metadata.ts"),
  ]);

  await recordUserSecurityEvent({
    userId,
    type,
    ...(headers && extractRequestMetadata(headers)),
  });
};

/**
 * The audit trail the settings page shows: password, 2FA, passkey and session changes, and failed
 * sign-ins. Only requests Better Auth answered with success are recorded, except the failed sign-in.
 */
export const recordAuthEvent = async (ctx: AuthMiddlewareContext) => {
  const didFail = ctx.context.returned instanceof APIError;

  if (ctx.path === "/sign-in/email" && didFail) {
    const userId = await findUserIdByEmail(ctx.body);

    if (userId) {
      await recordSecurityEvent({
        userId,
        type: "SIGN_IN_FAIL",
        headers: ctx.headers,
      });
    }

    return;
  }

  if (didFail) {
    return;
  }

  const sessionUserId = ctx.context.session?.user.id ?? ctx.context.newSession?.user.id;

  if (
    ctx.path === "/two-factor/verify-totp" &&
    ctx.context.session &&
    !ctx.context.session.user.twoFactorEnabled
  ) {
    await recordSecurityEvent({
      userId: Number(ctx.context.session.user.id),
      type: "AUTH_2FA_ENABLE",
      headers: ctx.headers,
    });

    return;
  }

  if (!isSecurityEventPath(ctx.path) || !sessionUserId) {
    return;
  }

  await recordSecurityEvent({
    userId: Number(sessionUserId),
    type: SECURITY_EVENT_BY_PATH[ctx.path],
    headers: ctx.headers,
  });

  // A reset sends its own email from `onPasswordReset`. A change made while signed in still alerts the
  // owner, in case it was not them.
  if (ctx.path === "/change-password") {
    const { sendPasswordChangedEmail } = await import("./send-password-changed-email");

    await sendPasswordChangedEmail({
      userId: Number(sessionUserId),
      source: "UPDATE",
    });
  }
};

const findUserIdByEmail = async (body: unknown) => {
  if (
    typeof body !== "object" ||
    body === null ||
    !("email" in body) ||
    typeof body.email !== "string"
  ) {
    return undefined;
  }

  const [{ db }, { users }] = await Promise.all([
    import("../../../db/client"),
    import("../../../db/schema/index"),
  ]);

  const user = await db.query.users.findFirst({
    where: eq(users.email, body.email.toLowerCase()),
    columns: {
      id: true,
    },
  });

  return user?.id;
};
