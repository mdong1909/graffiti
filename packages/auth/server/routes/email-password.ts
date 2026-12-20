import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { sessions, userSecurityAuditLogs, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import {
  isDisposableEmail,
  isEmailDomainAllowedForSignup,
  isSigninEnabledForProvider,
  isSignupEnabledForProvider,
} from '@graffiti/lib/constants/auth';
import { EMAIL_VERIFICATION_STATE } from '@graffiti/lib/constants/email';
import { AppError } from '@graffiti/lib/errors/app-error';
import { jobsClient } from '@graffiti/lib/jobs/client';
import { disableTwoFactorAuthentication } from '@graffiti/lib/server-only/2fa/disable-2fa';
import { enableTwoFactorAuthentication } from '@graffiti/lib/server-only/2fa/enable-2fa';
import { isTwoFactorAuthenticationEnabled } from '@graffiti/lib/server-only/2fa/is-2fa-availble';
import { setupTwoFactorAuthentication } from '@graffiti/lib/server-only/2fa/setup-2fa';
import { validateTwoFactorAuthentication } from '@graffiti/lib/server-only/2fa/validate-2fa';
import { viewBackupCodes } from '@graffiti/lib/server-only/2fa/view-backup-codes';
import { verifyCaptchaToken } from '@graffiti/lib/server-only/captcha/verify-captcha';
import { rateLimitResponse } from '@graffiti/lib/server-only/rate-limit/rate-limit-middleware';
import {
  forgotPasswordRateLimit,
  loginRateLimit,
  resendVerifyEmailRateLimit,
  resetPasswordRateLimit,
  signupRateLimit,
  updatePasswordRateLimit,
  verifyEmailRateLimit,
} from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { getEmailBlocklistDomains } from '@graffiti/lib/server-only/site-settings/get-email-blocklist-domains';
import { createUser } from '@graffiti/lib/server-only/user/create-user';
import { forgotPassword } from '@graffiti/lib/server-only/user/forgot-password';
import { getMostRecentEmailVerificationToken } from '@graffiti/lib/server-only/user/get-most-recent-email-verification-token';
import { getUserByResetToken } from '@graffiti/lib/server-only/user/get-user-by-reset-token';
import { resetPassword } from '@graffiti/lib/server-only/user/reset-password';
import { deletedServiceAccountEmail } from '@graffiti/lib/server-only/user/service-accounts/deleted-account';
import { legacyServiceAccountEmail } from '@graffiti/lib/server-only/user/service-accounts/legacy-service-account';
import { updatePassword } from '@graffiti/lib/server-only/user/update-password';
import { verifyEmail } from '@graffiti/lib/server-only/user/verify-email';
import { UserAuthMethod } from '@graffiti/lib/types/user-auth-method';
import { sValidator } from '@hono/standard-validator';
import { compare } from '@node-rs/bcrypt';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { DateTime } from 'luxon';
import { z } from 'zod';

import { logger } from '@graffiti/lib/utils/logger';
import { AuthenticationErrorCode } from '../lib/errors/error-codes';
import { invalidateSessions } from '../lib/session/session';
import { getCsrfCookie } from '../lib/session/session-cookies';
import { onAuthorize } from '../lib/utils/authorizer';
import { getSession } from '../lib/utils/get-session';
import type { HonoAuthContext } from '../types/context';
import {
  ZForgotPasswordSchema,
  ZResendVerifyEmailSchema,
  ZResetPasswordSchema,
  ZSignInSchema,
  ZSignUpSchema,
  ZUpdatePasswordSchema,
  ZVerifyEmailSchema,
} from '../types/email-password';

export const emailPasswordRoute = new Hono<HonoAuthContext>()
  /**
   * Authorize endpoint.
   */
  .post('/authorize', sValidator('json', ZSignInSchema), async (c) => {
    const requestMetadata = c.get('requestMetadata');

    if (!isSigninEnabledForProvider('email')) {
      throw new AppError(AuthenticationErrorCode.SigninDisabled, {
        statusCode: 400,
      });
    }

    const { email, password, totpCode, backupCode, csrfToken, captchaToken } = c.req.valid('json');

    const loginLimitResult = await loginRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
      identifier: email.toLowerCase(),
    });

    const loginLimited = rateLimitResponse(c, loginLimitResult);

    if (loginLimited) {
      throw new HTTPException(429, {
        res: loginLimited,
      });
    }

    const csrfCookieToken = await getCsrfCookie(c);

    // Todo: (RR7) Add logging here.
    if (csrfToken !== csrfCookieToken || !csrfCookieToken) {
      throw new AppError(AuthenticationErrorCode.InvalidRequest, {
        message: 'Invalid CSRF token',
      });
    }

    await verifyCaptchaToken({
      token: captchaToken,
      ipAddress: requestMetadata.ipAddress,
    });

    if (email.toLowerCase() === legacyServiceAccountEmail() || email.toLowerCase() === deletedServiceAccountEmail()) {
      return c.text('FORBIDDEN', 403);
    }

    const user = await db.query.users.findFirst({
      where: eq(users.email, email.toLowerCase()),
    });

    if (!user || !user.password) {
      throw new AppError(AuthenticationErrorCode.InvalidCredentials, {
        message: 'Invalid email or password',
      });
    }

    const isPasswordsSame = await compare(password, user.password);

    if (!isPasswordsSame) {
      await db.insert(userSecurityAuditLogs).values({
        userId: user.id,
        ipAddress: requestMetadata.ipAddress,
        userAgent: requestMetadata.userAgent,
        type: UserSecurityAuditLogType.SIGN_IN_FAIL,
      });

      throw new AppError(AuthenticationErrorCode.InvalidCredentials, {
        message: 'Invalid email or password',
      });
    }

    const is2faEnabled = isTwoFactorAuthenticationEnabled({ user });

    if (is2faEnabled) {
      const isValid = await validateTwoFactorAuthentication({
        backupCode,
        totpCode,
        user,
      });

      if (!isValid) {
        await db.insert(userSecurityAuditLogs).values({
          userId: user.id,
          ipAddress: requestMetadata.ipAddress,
          userAgent: requestMetadata.userAgent,
          type: UserSecurityAuditLogType.SIGN_IN_2FA_FAIL,
        });

        throw new AppError(AuthenticationErrorCode.InvalidTwoFactorCode);
      }
    }

    if (!user.emailVerified) {
      const mostRecentToken = await getMostRecentEmailVerificationToken({
        userId: user.id,
      });

      if (
        !mostRecentToken ||
        mostRecentToken.expires.valueOf() <= Date.now() ||
        DateTime.fromJSDate(mostRecentToken.createdAt).diffNow('minutes').minutes > -5
      ) {
        await jobsClient.triggerJob({
          name: 'send.signup.confirmation.email',
          payload: {
            email: user.email,
          },
        });
      }

      throw new AppError('UNVERIFIED_EMAIL', {
        message: 'Unverified email',
      });
    }

    // The disabled check now lives inside `onAuthorize` so every sign-in path
    // (password, passkey, OAuth, OIDC) shares the same enforcement.
    await onAuthorize({ userId: user.id }, c);

    return c.text('', 201);
  })
  /**
   * Signup endpoint.
   */
  .post('/signup', sValidator('json', ZSignUpSchema), async (c) => {
    const requestMetadata = c.get('requestMetadata');

    if (!isSignupEnabledForProvider('email')) {
      throw new AppError(AuthenticationErrorCode.SignupDisabled, {
        statusCode: 400,
      });
    }

    const { name, email, password, signature, captchaToken } = c.req.valid('json');

    const signupLimitResult = await signupRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
    });

    const signupLimited = rateLimitResponse(c, signupLimitResult);

    if (signupLimited) {
      throw new HTTPException(429, {
        res: signupLimited,
      });
    }

    await verifyCaptchaToken({
      token: captchaToken,
      ipAddress: requestMetadata.ipAddress,
    });

    if (!isEmailDomainAllowedForSignup(email)) {
      throw new AppError(AuthenticationErrorCode.SignupDisabled, {
        statusCode: 400,
      });
    }

    const additionalBlockedDomains = await getEmailBlocklistDomains();

    if (isDisposableEmail(email, additionalBlockedDomains)) {
      throw new AppError(AuthenticationErrorCode.SignupDisposableEmail, {
        statusCode: 400,
      });
    }

    const user = await createUser({ name, email, password, signature }).catch((error: unknown) => {
      logger.error(error);
      throw error;
    });

    const adminRuleEngine = new AdminRuleEngine({ requestMetadata });

    await adminRuleEngine.run({
      trigger: 'USER_SIGNED_UP',
      user,
      signupMethod: UserAuthMethod.PASSWORD,
    });

    await jobsClient.triggerJob({
      name: 'send.signup.confirmation.email',
      payload: {
        email: user.email,
      },
    });

    return c.text('OK', 201);
  })
  /**
   * Update password endpoint.
   */
  .post('/update-password', sValidator('json', ZUpdatePasswordSchema), async (c) => {
    const { password, currentPassword, totpCode, backupCode } = c.req.valid('json');
    const requestMetadata = c.get('requestMetadata');

    if (!isSigninEnabledForProvider('email')) {
      throw new AppError(AuthenticationErrorCode.SigninDisabled, {
        statusCode: 400,
      });
    }

    const { session, user } = await getSession(c);

    const updateLimitResult = await updatePasswordRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
      identifier: String(user.id),
    });

    const updateLimited = rateLimitResponse(c, updateLimitResult);

    if (updateLimited) {
      throw new HTTPException(429, {
        res: updateLimited,
      });
    }

    await updatePassword({
      userId: user.id,
      password,
      currentPassword,
      totpCode,
      backupCode,
      requestMetadata,
    });

    const userSessionIds = await db
      .select({
        id: sessions.id,
      })
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, user.id satisfies number), // Incase we pass undefined somehow.
          ne(sessions.id, session.id),
        ),
      )
      .then((rows) => rows.map((s) => s.id));

    if (userSessionIds.length > 0) {
      await invalidateSessions({
        userId: user.id,
        sessionIds: userSessionIds,
        metadata: requestMetadata,
        isRevoke: true,
      });
    }

    return c.text('OK', 201);
  })
  /**
   * Verify email endpoint.
   */
  .post('/verify-email', sValidator('json', ZVerifyEmailSchema), async (c) => {
    const requestMetadata = c.get('requestMetadata');

    const { token } = c.req.valid('json');

    const verifyLimitResult = await verifyEmailRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
      identifier: token,
    });

    const verifyLimited = rateLimitResponse(c, verifyLimitResult);

    if (verifyLimited) {
      throw new HTTPException(429, {
        res: verifyLimited,
      });
    }

    const { state, userId } = await verifyEmail({ token });

    // If email is verified, automatically authenticate user.
    if (state === EMAIL_VERIFICATION_STATE.VERIFIED && userId !== null) {
      await onAuthorize({ userId }, c);
    }

    return c.json({
      state,
    });
  })
  /**
   * Resend verification email endpoint.
   */
  .post('/resend-verify-email', sValidator('json', ZResendVerifyEmailSchema), async (c) => {
    const requestMetadata = c.get('requestMetadata');

    const { email } = c.req.valid('json');

    const resendLimitResult = await resendVerifyEmailRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
      identifier: email.toLowerCase(),
    });

    const resendLimited = rateLimitResponse(c, resendLimitResult);

    if (resendLimited) {
      throw new HTTPException(429, {
        res: resendLimited,
      });
    }

    await jobsClient.triggerJob({
      name: 'send.signup.confirmation.email',
      payload: {
        email,
      },
    });

    return c.text('OK', 201);
  })
  /**
   * Forgot password endpoint.
   */
  .post('/forgot-password', sValidator('json', ZForgotPasswordSchema), async (c) => {
    const requestMetadata = c.get('requestMetadata');

    if (!isSigninEnabledForProvider('email')) {
      throw new AppError(AuthenticationErrorCode.SigninDisabled, {
        statusCode: 400,
      });
    }

    const { email } = c.req.valid('json');

    const forgotLimitResult = await forgotPasswordRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
      identifier: email.toLowerCase(),
    });

    const forgotLimited = rateLimitResponse(c, forgotLimitResult);

    if (forgotLimited) {
      throw new HTTPException(429, {
        res: forgotLimited,
      });
    }

    if (email.toLowerCase() === legacyServiceAccountEmail() || email.toLowerCase() === deletedServiceAccountEmail()) {
      return c.text('FORBIDDEN', 403);
    }

    await forgotPassword({
      email,
    });

    return c.text('OK', 201);
  })
  /**
   * Reset password endpoint.
   */
  .post('/reset-password', sValidator('json', ZResetPasswordSchema), async (c) => {
    const requestMetadata = c.get('requestMetadata');

    if (!isSigninEnabledForProvider('email')) {
      throw new AppError(AuthenticationErrorCode.SigninDisabled, {
        statusCode: 400,
      });
    }

    const { token, password } = c.req.valid('json');

    const resetLimitResult = await resetPasswordRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
      identifier: token,
    });

    const resetLimited = rateLimitResponse(c, resetLimitResult);

    if (resetLimited) {
      throw new HTTPException(429, {
        res: resetLimited,
      });
    }

    const user = await getUserByResetToken({ token });

    if (
      user.email.toLowerCase() === legacyServiceAccountEmail() ||
      user.email.toLowerCase() === deletedServiceAccountEmail()
    ) {
      return c.text('FORBIDDEN', 403);
    }

    const { userId } = await resetPassword({
      token,
      password,
      requestMetadata,
    });

    // Invalidate all sessions after successful password reset
    const userSessionIds = await db
      .select({
        id: sessions.id,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId satisfies number)) // Incase we pass undefined somehow.
      .then((rows) => rows.map((session) => session.id));

    if (userSessionIds.length > 0) {
      await invalidateSessions({
        userId,
        sessionIds: userSessionIds,
        metadata: requestMetadata,
        isRevoke: true,
      });
    }

    return c.text('OK', 201);
  })
  /**
   * Setup two factor authentication.
   */
  .post('/2fa/setup', async (c) => {
    const { user } = await getSession(c);

    const result = await setupTwoFactorAuthentication({
      user,
    });

    return c.json({
      success: true,
      secret: result.secret,
      uri: result.uri,
    });
  })
  /**
   * Enable two factor authentication.
   */
  .post(
    '/2fa/enable',
    sValidator(
      'json',
      z.object({
        code: z.string(),
      }),
    ),
    async (c) => {
      const requestMetadata = c.get('requestMetadata');

      const { user: sessionUser } = await getSession(c);

      const user = await db
        .select({
          id: users.id,
          email: users.email,
          twoFactorEnabled: users.twoFactorEnabled,
          twoFactorSecret: users.twoFactorSecret,
        })
        .from(users)
        .where(eq(users.id, sessionUser.id))
        .limit(1)
        .then(([row]) => row ?? null);

      if (!user) {
        throw new AppError(AuthenticationErrorCode.InvalidRequest);
      }

      const { code } = c.req.valid('json');

      const result = await enableTwoFactorAuthentication({
        user,
        code,
        requestMetadata,
      });

      return c.json({
        success: true,
        recoveryCodes: result.recoveryCodes,
      });
    },
  )
  /**
   * Disable two factor authentication.
   */
  .post(
    '/2fa/disable',
    sValidator(
      'json',
      z.object({
        totpCode: z.string().trim().optional(),
        backupCode: z.string().trim().optional(),
      }),
    ),
    async (c) => {
      const requestMetadata = c.get('requestMetadata');

      const { user: sessionUser } = await getSession(c);

      const user = await db
        .select({
          id: users.id,
          email: users.email,
          twoFactorEnabled: users.twoFactorEnabled,
          twoFactorSecret: users.twoFactorSecret,
          twoFactorBackupCodes: users.twoFactorBackupCodes,
        })
        .from(users)
        .where(eq(users.id, sessionUser.id))
        .limit(1)
        .then(([row]) => row ?? null);

      if (!user) {
        throw new AppError(AuthenticationErrorCode.InvalidRequest);
      }

      const { totpCode, backupCode } = c.req.valid('json');

      await disableTwoFactorAuthentication({
        user,
        totpCode,
        backupCode,
        requestMetadata,
      });

      return c.text('OK', 201);
    },
  )
  /**
   * View backup codes.
   */
  .post(
    '/2fa/view-recovery-codes',
    sValidator(
      'json',
      z.object({
        token: z.string(),
      }),
    ),
    async (c) => {
      const { user: sessionUser } = await getSession(c);

      const user = await db
        .select({
          id: users.id,
          email: users.email,
          twoFactorEnabled: users.twoFactorEnabled,
          twoFactorSecret: users.twoFactorSecret,
          twoFactorBackupCodes: users.twoFactorBackupCodes,
        })
        .from(users)
        .where(eq(users.id, sessionUser.id))
        .limit(1)
        .then(([row]) => row ?? null);

      if (!user) {
        throw new AppError(AuthenticationErrorCode.InvalidRequest);
      }

      const { token } = c.req.valid('json');

      const backupCodes = await viewBackupCodes({
        user,
        token,
      });

      return c.json({
        success: true,
        backupCodes,
      });
    },
  );
