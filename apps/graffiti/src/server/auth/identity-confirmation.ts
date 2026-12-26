import { randomInt } from "node:crypto";

import { getAuthenticatorOptions } from "@graffiti/server/2fa/authenticator.ts";
import { hashString } from "@graffiti/server/crypto/hash-string.ts";
import { AUTHENTICATOR_TRANSPORTS } from "@graffiti/shared/constants/passkey-transports.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import {
  IdentityConfirmationMethod,
  IdentityConfirmationPurpose,
} from "@graffiti/shared/records/enums.ts";
import type { TAuthenticationResponseJSONSchema } from "@graffiti/shared/types/webauthn.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { isOneOf } from "@graffiti/shared/utils/one-of.ts";
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { and, eq, gt, isNotNull, isNull, lt } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Db, Tx } from "../../../db/client";
import { accounts, identityConfirmations, passkeys } from "../../../db/schema/index";
import { verifyPassword } from "../2fa/verify-password";
import { assertRateLimit } from "../rate-limit/rate-limit-middleware";
import { confirmIdentityRateLimit } from "../rate-limit/rate-limits";

const CHALLENGE_LIFETIME_MS = 2 * 60 * 1000;
const CONFIRMATION_LIFETIME_MS = 5 * 60 * 1000;
const SIGN_IN_LIFETIME_MS = 10 * 60 * 1000;

export const EMAIL_CODE_LIFETIME_MINUTES = 10;

/**
 * Whose identity is confirmed, at which session, and for what. A confirmation counts for exactly this and nothing else.
 */
export type ConfirmationSubject = {
  userId: number;
  sessionId: number;
} & (
  | {
      purpose: typeof IdentityConfirmationPurpose.SIGN;
      recipientId: number;
    }
  | {
      purpose: typeof IdentityConfirmationPurpose.ADD_PASSKEY;
    }
);

export type ConfirmationMethods = {
  hasPassword: boolean;
  hasPasskey: boolean;
};

/**
 * What the person can prove their identity with. Someone who has only signed in with Google has neither.
 */
export const getConfirmationMethods = async (userId: number): Promise<ConfirmationMethods> => {
  const [password, passkey] = await Promise.all([
    db.query.accounts.findFirst({
      where: and(
        eq(accounts.userId, userId),
        eq(accounts.providerId, "credential"),
        isNotNull(accounts.password),
      ),
      columns: {
        id: true,
      },
    }),
    db.query.passkeys.findFirst({
      where: eq(passkeys.userId, userId),
      columns: {
        id: true,
      },
    }),
  ]);

  return {
    hasPassword: password !== undefined,
    hasPasskey: passkey !== undefined,
  };
};

/**
 * Asks for one of the person's passkeys. The challenge is stored, so it can be answered only once.
 */
export const createPasskeyChallenge = async (subject: ConfirmationSubject) => {
  const { rpId, timeout } = getAuthenticatorOptions();

  const ownPasskeys = await db.query.passkeys.findMany({
    where: eq(passkeys.userId, subject.userId),
    columns: {
      credentialID: true,
      transports: true,
    },
  });

  if (ownPasskeys.length === 0) {
    throw createNotConfirmedError();
  }

  const options = await generateAuthenticationOptions({
    rpID: rpId,
    // The device checks a fingerprint, face or PIN, so holding an unlocked device is not enough.
    userVerification: "required",
    timeout,
    allowCredentials: ownPasskeys.map((passkey) => ({
      id: passkey.credentialID,
      transports: parseTransports(passkey.transports),
    })),
  });

  await deleteExpiredConfirmations(subject.userId);

  const [{ id }] = await db
    .insert(identityConfirmations)
    .values({
      ...toColumns(subject),
      challenge: options.challenge,
      expiresAt: new Date(Date.now() + CHALLENGE_LIFETIME_MS),
    })
    .returning({
      id: identityConfirmations.id,
    });

  return {
    challengeId: id,
    options,
  };
};

type ConfirmWithPasswordOptions = {
  subject: ConfirmationSubject;
  password: string;
  ip: string | undefined;
};

export const confirmWithPassword = async ({
  subject,
  password,
  ip,
}: ConfirmWithPasswordOptions) => {
  await countAttempt(subject, ip);

  if (!(await verifyPassword({ userId: subject.userId, password }))) {
    throw createNotConfirmedError();
  }

  await deleteExpiredConfirmations(subject.userId);

  const [{ id }] = await db
    .insert(identityConfirmations)
    .values({
      ...toColumns(subject),
      ...passedWith(IdentityConfirmationMethod.PASSWORD),
    })
    .returning({
      id: identityConfirmations.id,
    });

  await confirmIdentityRateLimit.reset(String(subject.userId));

  return { confirmationId: id };
};

type ConfirmWithPasskeyOptions = {
  subject: ConfirmationSubject;
  challengeId: string;
  authenticationResponse: TAuthenticationResponseJSONSchema;
  ip: string | undefined;
};

export const confirmWithPasskey = async ({
  subject,
  challengeId,
  authenticationResponse,
  ip,
}: ConfirmWithPasskeyOptions) => {
  await countAttempt(subject, ip);

  const challenge = await takeChallenge(subject, challengeId);

  const passkey = await db.query.passkeys.findFirst({
    where: and(
      eq(passkeys.credentialID, authenticationResponse.id),
      eq(passkeys.userId, subject.userId),
    ),
  });

  if (!passkey) {
    throw createNotConfirmedError();
  }

  const { rpId, origin } = getAuthenticatorOptions();

  const verification = await verifyAuthenticationResponse({
    response: authenticationResponse,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: rpId,
    requireUserVerification: true,
    credential: {
      id: passkey.credentialID,
      // Better Auth stores it as plain base64, not base64url.
      publicKey: isoBase64URL.toBuffer(passkey.publicKey, "base64"),
      counter: passkey.counter,
      transports: parseTransports(passkey.transports),
    },
  }).catch((error: unknown) => {
    logger.warn({ err: error }, "A passkey answer could not be verified");

    return null;
  });

  if (verification?.verified !== true) {
    throw createNotConfirmedError();
  }

  await db
    .update(passkeys)
    .set({
      counter: verification.authenticationInfo.newCounter,
    })
    .where(eq(passkeys.id, passkey.id));

  await db
    .update(identityConfirmations)
    .set(passedWith(IdentityConfirmationMethod.PASSKEY))
    .where(eq(identityConfirmations.id, challengeId));

  await confirmIdentityRateLimit.reset(String(subject.userId));

  return { confirmationId: challengeId };
};

type AddPasskeySubject = Extract<
  ConfirmationSubject,
  { purpose: typeof IdentityConfirmationPurpose.ADD_PASSKEY }
>;

/**
 * Makes the code that is emailed to someone with no password and no passkey. A new code replaces the one before it.
 */
export const createEmailCode = async (subject: AddPasskeySubject) => {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");

  await db.transaction(async (tx) => {
    await tx
      .delete(identityConfirmations)
      .where(and(isAbout(subject), isNotNull(identityConfirmations.codeHash)));

    await tx.insert(identityConfirmations).values({
      ...toColumns(subject),
      codeHash: hashCode(subject, code),
      expiresAt: new Date(Date.now() + EMAIL_CODE_LIFETIME_MINUTES * 60 * 1000),
    });
  });

  return code;
};

type ConfirmWithEmailCodeOptions = {
  subject: AddPasskeySubject;
  code: string;
  ip: string | undefined;
};

export const confirmWithEmailCode = async ({ subject, code, ip }: ConfirmWithEmailCodeOptions) => {
  await countAttempt(subject, ip);

  const passed = await db
    .update(identityConfirmations)
    .set({
      ...passedWith(IdentityConfirmationMethod.EMAIL_CODE),
      codeHash: null,
    })
    .where(
      and(
        isAbout(subject),
        eq(identityConfirmations.codeHash, hashCode(subject, code)),
        isNull(identityConfirmations.passedAt),
        gt(identityConfirmations.expiresAt, new Date()),
      ),
    )
    .returning({
      id: identityConfirmations.id,
    });

  if (passed.length === 0) {
    throw createNotConfirmedError();
  }

  await confirmIdentityRateLimit.reset(String(subject.userId));
};

type SignInSubject = {
  userId: number;
  sessionId: number;
};

type RecordSignInOptions = SignInSubject & {
  method: typeof IdentityConfirmationMethod.PASSWORD | typeof IdentityConfirmationMethod.PASSKEY;
};

/**
 * Keeps that a session was opened with a password or passkey, so its owner isn't asked again to sign a document in the
 * next minutes. Never call it for another way in: whoever finds an open session can link a provider of their own and
 * sign in with that.
 */
export const recordSignIn = async ({ userId, sessionId, method }: RecordSignInOptions) => {
  await deleteExpiredConfirmations(userId);

  await db.insert(identityConfirmations).values({
    userId,
    sessionId,
    purpose: IdentityConfirmationPurpose.SIGN_IN,
    method,
    passedAt: new Date(),
    expiresAt: new Date(Date.now() + SIGN_IN_LIFETIME_MS),
  });
};

/**
 * How this session was opened and until when that counts, or null when it was too long ago or by other means.
 */
export const findRecentSignIn = async (client: Db | Tx, { userId, sessionId }: SignInSubject) => {
  const [signIn] = await client
    .select({
      method: identityConfirmations.method,
      expiresAt: identityConfirmations.expiresAt,
    })
    .from(identityConfirmations)
    .where(
      and(
        eq(identityConfirmations.userId, userId),
        eq(identityConfirmations.sessionId, sessionId),
        eq(identityConfirmations.purpose, IdentityConfirmationPurpose.SIGN_IN),
        isUsable(),
      ),
    )
    .limit(1);

  return signIn?.method
    ? {
        method: signIn.method,
        expiresAt: signIn.expiresAt,
      }
    : null;
};

type SpendConfirmationOptions = {
  subject: ConfirmationSubject;

  /**
   * The confirmation the caller was given. Adding a passkey has no place to carry one, so there any confirmation of
   * the subject counts, and all of them are used up together.
   */
  confirmationId?: string;
};

/**
 * Uses up a confirmation and answers how the person confirmed. Throws `CONFIRMATION_REQUIRED` when there is none for
 * exactly this subject, or it has expired or been used. Run it in the transaction it protects: it is given back when
 * that rolls back, and of two transactions racing for it only one gets it.
 */
export const spendConfirmation = async (
  client: Db | Tx,
  { subject, confirmationId }: SpendConfirmationOptions,
) => {
  if (subject.purpose === IdentityConfirmationPurpose.SIGN && !confirmationId) {
    throw createConfirmationRequiredError();
  }

  const [used] = await client
    .update(identityConfirmations)
    .set({
      usedAt: new Date(),
    })
    .where(
      and(
        isAbout(subject),
        confirmationId ? eq(identityConfirmations.id, confirmationId) : undefined,
        isUsable(),
      ),
    )
    .returning({
      method: identityConfirmations.method,
    });

  if (!used?.method) {
    throw createConfirmationRequiredError();
  }

  return used.method;
};

/**
 * Whether the subject has a confirmation that could be used now, without using it.
 */
export const hasConfirmation = async (subject: ConfirmationSubject) => {
  const confirmation = await db.query.identityConfirmations.findFirst({
    where: and(isAbout(subject), isUsable()),
    columns: {
      id: true,
    },
  });

  return confirmation !== undefined;
};

/**
 * Takes the challenge out of its row in one statement, so a second answer to it finds nothing.
 */
const takeChallenge = async (subject: ConfirmationSubject, challengeId: string) =>
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        challenge: identityConfirmations.challenge,
      })
      .from(identityConfirmations)
      .where(
        and(
          eq(identityConfirmations.id, challengeId),
          isAbout(subject),
          isNotNull(identityConfirmations.challenge),
          gt(identityConfirmations.expiresAt, new Date()),
        ),
      )
      .for("update");

    if (!row?.challenge) {
      throw createNotConfirmedError();
    }

    await tx
      .update(identityConfirmations)
      .set({
        challenge: null,
      })
      .where(eq(identityConfirmations.id, challengeId));

    return row.challenge;
  });

const countAttempt = async (subject: ConfirmationSubject, ip: string | undefined) => {
  assertRateLimit(
    await confirmIdentityRateLimit.check({
      ip,
      identifier: String(subject.userId),
    }),
  );
};

const toColumns = (subject: ConfirmationSubject) => ({
  userId: subject.userId,
  sessionId: subject.sessionId,
  purpose: subject.purpose,
  recipientId: subject.purpose === IdentityConfirmationPurpose.SIGN ? subject.recipientId : null,
});

const isAbout = (subject: ConfirmationSubject) =>
  and(
    eq(identityConfirmations.userId, subject.userId),
    eq(identityConfirmations.sessionId, subject.sessionId),
    eq(identityConfirmations.purpose, subject.purpose),
    subject.purpose === IdentityConfirmationPurpose.SIGN
      ? eq(identityConfirmations.recipientId, subject.recipientId)
      : isNull(identityConfirmations.recipientId),
  );

const isUsable = () =>
  and(
    isNotNull(identityConfirmations.passedAt),
    isNull(identityConfirmations.usedAt),
    gt(identityConfirmations.expiresAt, new Date()),
  );

const passedWith = (method: IdentityConfirmationMethod) => ({
  method,
  passedAt: new Date(),
  expiresAt: new Date(Date.now() + CONFIRMATION_LIFETIME_MS),
});

const hashCode = (subject: AddPasskeySubject, code: string) =>
  hashString(`${subject.userId}:${subject.sessionId}:${code}`);

const deleteExpiredConfirmations = async (userId: number) => {
  await db
    .delete(identityConfirmations)
    .where(
      and(
        eq(identityConfirmations.userId, userId),
        lt(identityConfirmations.expiresAt, new Date()),
      ),
    );
};

const createNotConfirmedError = () =>
  new AppError("IDENTITY_NOT_CONFIRMED", {
    message: "The password, passkey or code is not right",
    statusCode: 403,
  });

const createConfirmationRequiredError = () =>
  new AppError("CONFIRMATION_REQUIRED", {
    message: "Confirm who you are to continue",
    statusCode: 403,
  });

// Better Auth keeps a passkey's transports as one comma-separated string.
const parseTransports = (transports: string | null) =>
  (transports ?? "").split(",").filter((transport) => isOneOf(AUTHENTICATOR_TRANSPORTS, transport));
