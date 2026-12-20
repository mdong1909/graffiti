import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { anonymousVerificationTokens, passkeys, userSecurityAuditLogs } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { rateLimitResponse } from '@graffiti/lib/server-only/rate-limit/rate-limit-middleware';
import { passkeyRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { deletedServiceAccountEmail } from '@graffiti/lib/server-only/user/service-accounts/deleted-account';
import { legacyServiceAccountEmail } from '@graffiti/lib/server-only/user/service-accounts/legacy-service-account';
import type { TAuthenticationResponseJSONSchema } from '@graffiti/lib/types/webauthn';
import { ZAuthenticationResponseJSONSchema } from '@graffiti/lib/types/webauthn';
import { getAuthenticatorOptions } from '@graffiti/lib/utils/authenticator';
import { sValidator } from '@hono/standard-validator';
import { verifyAuthenticationResponse } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import { onAuthorize } from '../lib/utils/authorizer';
import type { HonoAuthContext } from '../types/context';
import { ZPasskeyAuthorizeSchema } from '../types/passkey';

export const passkeyRoute = new Hono<HonoAuthContext>()
  /**
   * Authorize endpoint.
   */
  .post('/authorize', sValidator('json', ZPasskeyAuthorizeSchema), async (c) => {
    const requestMetadata = c.get('requestMetadata');

    const passkeyLimitResult = await passkeyRateLimit.check({
      ip: requestMetadata.ipAddress ?? 'unknown',
    });

    const passkeyLimited = rateLimitResponse(c, passkeyLimitResult);

    if (passkeyLimited) {
      throw new HTTPException(429, {
        res: passkeyLimited,
      });
    }

    const { csrfToken, credential } = c.req.valid('json');

    if (typeof csrfToken !== 'string' || csrfToken.length === 0) {
      throw new AppError(AppErrorCode.INVALID_REQUEST);
    }

    let requestBodyCrediential: TAuthenticationResponseJSONSchema;

    try {
      const parsedBodyCredential: unknown = JSON.parse(credential);
      requestBodyCrediential = ZAuthenticationResponseJSONSchema.parse(parsedBodyCredential);
    } catch {
      throw new AppError(AppErrorCode.INVALID_REQUEST);
    }

    const [challengeToken] = await db
      .delete(anonymousVerificationTokens)
      .where(eq(anonymousVerificationTokens.id, csrfToken))
      .returning()
      .catch(() => []);

    if (!challengeToken) {
      throw new AppError(AppErrorCode.INVALID_REQUEST);
    }

    if (challengeToken.expiresAt < new Date()) {
      throw new AppError(AppErrorCode.EXPIRED_CODE);
    }

    const passkey = await db.query.passkeys.findFirst({
      where: eq(passkeys.credentialId, Buffer.from(requestBodyCrediential.id, 'base64')),
      with: {
        user: {
          columns: {
            id: true,
            email: true,
            name: true,
            emailVerified: true,
          },
        },
      },
    });

    if (!passkey) {
      throw new AppError(AppErrorCode.NOT_SETUP);
    }

    const user = passkey.user;

    if (
      user.email.toLowerCase() === legacyServiceAccountEmail() ||
      user.email.toLowerCase() === deletedServiceAccountEmail()
    ) {
      return c.text('FORBIDDEN', 403);
    }

    const { rpId, origin } = getAuthenticatorOptions();

    const verification = await verifyAuthenticationResponse({
      response: requestBodyCrediential,
      expectedChallenge: challengeToken.token,
      expectedOrigin: origin,
      expectedRPID: rpId,
      credential: {
        id: isoBase64URL.fromBuffer(new Uint8Array(passkey.credentialId)),
        publicKey: new Uint8Array(passkey.credentialPublicKey),
        counter: Number(passkey.counter),
      },
    }).catch(() => null);

    if (!verification?.verified) {
      await db.insert(userSecurityAuditLogs).values({
        userId: user.id,
        ipAddress: requestMetadata.ipAddress,
        userAgent: requestMetadata.userAgent,
        type: UserSecurityAuditLogType.SIGN_IN_PASSKEY_FAIL,
      });

      throw new AppError(AppErrorCode.INVALID_REQUEST);
    }

    await db
      .update(passkeys)
      .set({
        lastUsedAt: new Date(),
        counter: verification.authenticationInfo.newCounter,
      })
      .where(eq(passkeys.id, passkey.id));

    await onAuthorize({ userId: user.id }, c);

    return c.json(
      {
        url: '/',
      },
      200,
    );
  });
