import { getAuthenticatorOptions } from "@graffiti/server/2fa/authenticator.ts";
import { sign } from "@graffiti/server/crypto/sign.ts";
import { verify } from "@graffiti/server/crypto/verify.ts";
import { AUTHENTICATOR_TRANSPORTS } from "@graffiti/shared/constants/passkey-transports.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TAuthenticationResponseJSONSchema } from "@graffiti/shared/types/webauthn.ts";
import { isOneOf } from "@graffiti/shared/utils/one-of.ts";
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../db/client";
import { passkeys } from "../../../db/schema/index";

// Verifies a passkey assertion for a recipient who already has a session, without touching the
// session. Better Auth's `passkey` plugin only offers sign-in, which would issue a second session,
// so the document auth check reads the plugin's `passkey` table and verifies the assertion itself.
// The challenge is not stored: `tokenReference` carries it, signed with the secondary key.

const CHALLENGE_LIFETIME_MS = 2 * 60 * 1000;

const ZChallengeSchema = z.object({
  userId: z.number(),
  challenge: z.string(),
  expiresAt: z.number(),
});

type CreatePasskeyStepUpOptionsOptions = {
  userId: number;

  /**
   * The ID of the passkey to request authentication for.
   *
   * If not set, we allow the browser client to handle choosing.
   */
  preferredPasskeyId?: number;
};

export const createPasskeyStepUpOptions = async ({
  userId,
  preferredPasskeyId,
}: CreatePasskeyStepUpOptionsOptions) => {
  const { rpId, timeout } = getAuthenticatorOptions();

  const preferredPasskey = preferredPasskeyId
    ? await db.query.passkeys.findFirst({
        where: and(eq(passkeys.userId, userId), eq(passkeys.id, preferredPasskeyId)),
        columns: {
          credentialID: true,
          transports: true,
        },
      })
    : undefined;

  if (preferredPasskeyId && !preferredPasskey) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Requested passkey not found",
    });
  }

  const options = await generateAuthenticationOptions({
    rpID: rpId,
    userVerification: "preferred",
    timeout,
    allowCredentials: preferredPasskey
      ? [
          {
            id: preferredPasskey.credentialID,
            transports: parseTransports(preferredPasskey.transports),
          },
        ]
      : undefined,
  });

  const challenge = {
    userId,
    challenge: options.challenge,
    expiresAt: Date.now() + CHALLENGE_LIFETIME_MS,
  } satisfies z.infer<typeof ZChallengeSchema>;

  return {
    tokenReference: `${isoBase64URL.fromUTF8String(JSON.stringify(challenge))}.${sign(challenge)}`,
    options,
  };
};

type VerifyPasskeyStepUpOptions = {
  /**
   * The ID of the user who initiated the request.
   */
  userId: number;

  /**
   * The `tokenReference` `createPasskeyStepUpOptions` returned.
   */
  tokenReference: string;

  authenticationResponse: TAuthenticationResponseJSONSchema;

  now?: Date;
};

/**
 * Whether the assertion answers a challenge issued to this user and signs with one of their passkeys.
 */
export const isPasskeyStepUpValid = async (
  options: VerifyPasskeyStepUpOptions,
): Promise<boolean> => {
  return await verifyPasskeyStepUp(options)
    .then(() => true)
    .catch(() => false);
};

const verifyPasskeyStepUp = async ({
  userId,
  tokenReference,
  authenticationResponse,
  now = new Date(),
}: VerifyPasskeyStepUpOptions): Promise<void> => {
  const challenge = readChallenge(tokenReference);

  if (challenge.userId !== userId) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Challenge was issued to another user",
    });
  }

  if (challenge.expiresAt < now.getTime()) {
    throw new AppError(AppErrorCode.EXPIRED_CODE, {
      message: "Token expired",
    });
  }

  const passkey = await db.query.passkeys.findFirst({
    where: and(eq(passkeys.credentialID, authenticationResponse.id), eq(passkeys.userId, userId)),
  });

  if (!passkey) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Passkey not found",
    });
  }

  const { rpId, origin } = getAuthenticatorOptions();

  const verification = await verifyAuthenticationResponse({
    response: authenticationResponse,
    expectedChallenge: challenge.challenge,
    expectedOrigin: origin,
    expectedRPID: rpId,
    credential: {
      id: passkey.credentialID,
      publicKey: isoBase64URL.toBuffer(passkey.publicKey),
      counter: passkey.counter,
      transports: parseTransports(passkey.transports),
    },
  }).catch(() => null);

  if (verification?.verified !== true) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "User is not authorized",
    });
  }

  await db
    .update(passkeys)
    .set({
      counter: verification.authenticationInfo.newCounter,
    })
    .where(eq(passkeys.id, passkey.id));
};

const readChallenge = (tokenReference: string) => {
  const [payload, signature, ...rest] = tokenReference.split(".");

  if (!payload || !signature || rest.length > 0) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Malformed token",
    });
  }

  const parsed = ZChallengeSchema.safeParse(JSON.parse(isoBase64URL.toUTF8String(payload)));

  if (!parsed.success || !verify(parsed.data, signature)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Token not valid",
    });
  }

  return parsed.data;
};

// Better Auth keeps a passkey's transports as one comma-separated string.
const parseTransports = (transports: string | null) =>
  (transports ?? "").split(",").filter((transport) => isOneOf(AUTHENTICATOR_TRANSPORTS, transport));
