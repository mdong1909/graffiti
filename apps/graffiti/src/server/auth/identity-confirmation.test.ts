import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";

import { toBuffer } from "@graffiti/server/buffer.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import {
  IdentityConfirmationMethod,
  IdentityConfirmationPurpose,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { accounts, identityConfirmations, passkeys, sessions } from "../../../db/schema/index";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import {
  confirmWithEmailCode,
  confirmWithPasskey,
  confirmWithPassword,
  createEmailCode,
  createPasskeyChallenge,
  spendConfirmation,
} from "./identity-confirmation";
import { assertMayProveByEmail, getPasskeyProofSubject } from "./passkey-proof";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const IP = "203.0.113.7";
const NOT_CONFIRMED = { code: "IDENTITY_NOT_CONFIRMED" };
const CONFIRMATION_REQUIRED = { code: "CONFIRMATION_REQUIRED" };

const seedSubject = async () => {
  const { user } = await seedUser();
  const [session] = await db
    .insert(sessions)
    .values({
      userId: user.id,
      token: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();

  return {
    purpose: IdentityConfirmationPurpose.ADD_PASSKEY,
    userId: user.id,
    sessionId: session.id,
  };
};

const removePassword = async (userId: number) => {
  await db.delete(accounts).where(eq(accounts.userId, userId));
};

// The start of an Ed25519 public key as an authenticator sends it (COSE), before its 32 bytes.
const COSE_ED25519_PREFIX = [0xa4, 0x01, 0x01, 0x03, 0x27, 0x20, 0x06, 0x21, 0x58, 0x20];

const joinBytes = (...parts: Array<Iterable<number>>) =>
  toBuffer(new Uint8Array(parts.flatMap((part) => [...part])));

/**
 * A key whose stored form has `+` or `/`, as most have. Better Auth stores plain base64, which a base64url decoder
 * reads as another key.
 */
const createKeyPair = () => {
  for (;;) {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519");
    const rawKey = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
    const storedKey = joinBytes(COSE_ED25519_PREFIX, rawKey).toString("base64");

    if (/[+/]/.test(storedKey)) {
      return { storedKey, privateKey };
    }
  }
};

/** Gives the person a passkey, and answers challenges the way their device would. */
const addPasskey = async (userId: number) => {
  const { storedKey, privateKey } = createKeyPair();
  const credentialID = randomBytes(32).toString("base64url");

  await db.insert(passkeys).values({
    userId,
    credentialID,
    publicKey: storedKey,
    counter: 0,
    deviceType: "singleDevice",
    backedUp: false,
    transports: "internal",
  });

  return {
    answer: (challenge: string, { isUserVerified = true } = {}) => {
      const appUrl = new URL(getAppUrl());
      const clientData = toBuffer(
        new TextEncoder().encode(
          JSON.stringify({ type: "webauthn.get", challenge, origin: appUrl.origin }),
        ),
      );
      const authenticatorData = joinBytes(createHash("sha256").update(appUrl.hostname).digest(), [
        isUserVerified ? 0x05 : 0x01,
        0,
        0,
        0,
        1,
      ]);
      const signature = sign(
        null,
        joinBytes(authenticatorData, createHash("sha256").update(clientData).digest()),
        privateKey,
      );

      return {
        id: credentialID,
        rawId: credentialID,
        type: "public-key" as const,
        clientExtensionResults: {},
        response: {
          clientDataJSON: clientData.toString("base64url"),
          authenticatorData: authenticatorData.toString("base64url"),
          signature: signature.toString("base64url"),
        },
      };
    },
  };
};

describe("confirmWithPassword", () => {
  it("refuses a wrong password and stores nothing", async () => {
    const subject = await seedSubject();

    await expect(
      confirmWithPassword({ subject, password: "wrong-password", ip: IP }),
    ).rejects.toMatchObject(NOT_CONFIRMED);

    expect(
      await db.$count(identityConfirmations, eq(identityConfirmations.userId, subject.userId)),
    ).toBe(0);
  });

  it("stops after five wrong passwords, even for the right one", async () => {
    const subject = await seedSubject();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(
        confirmWithPassword({ subject, password: "wrong-password", ip: `203.0.113.${attempt}` }),
      ).rejects.toMatchObject(NOT_CONFIRMED);
    }

    await expect(
      confirmWithPassword({ subject, password: "password", ip: IP }),
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("counts once, and not for another purpose", async () => {
    const subject = await seedSubject();
    const { confirmationId } = await confirmWithPassword({ subject, password: "password", ip: IP });

    await expect(
      spendConfirmation(db, {
        subject: { ...subject, purpose: IdentityConfirmationPurpose.SIGN, recipientId: 1 },
        confirmationId,
      }),
    ).rejects.toMatchObject(CONFIRMATION_REQUIRED);

    expect(await spendConfirmation(db, { subject })).toBe(IdentityConfirmationMethod.PASSWORD);
    await expect(spendConfirmation(db, { subject })).rejects.toMatchObject(CONFIRMATION_REQUIRED);
  });
});

describe("createPasskeyChallenge", () => {
  it("refuses someone without a passkey", async () => {
    await expect(createPasskeyChallenge(await seedSubject())).rejects.toMatchObject(NOT_CONFIRMED);
  });
});

describe("confirmWithPasskey", () => {
  it("confirms once for each challenge", async () => {
    const subject = await seedSubject();
    const device = await addPasskey(subject.userId);
    const { challengeId, options } = await createPasskeyChallenge(subject);
    const answer = {
      subject,
      challengeId,
      authenticationResponse: device.answer(options.challenge),
      ip: IP,
    };

    expect(await confirmWithPasskey(answer)).toEqual({ confirmationId: challengeId });
    await expect(confirmWithPasskey(answer)).rejects.toMatchObject(NOT_CONFIRMED);
    expect(await spendConfirmation(db, { subject })).toBe(IdentityConfirmationMethod.PASSKEY);
  });

  it("refuses an unlocked device that did not check who holds it", async () => {
    const subject = await seedSubject();
    const device = await addPasskey(subject.userId);
    const { challengeId, options } = await createPasskeyChallenge(subject);

    await expect(
      confirmWithPasskey({
        subject,
        challengeId,
        authenticationResponse: device.answer(options.challenge, { isUserVerified: false }),
        ip: IP,
      }),
    ).rejects.toMatchObject(NOT_CONFIRMED);
  });

  it("refuses another person's passkey", async () => {
    const subject = await seedSubject();
    const other = await seedSubject();

    await addPasskey(subject.userId);

    const otherDevice = await addPasskey(other.userId);
    const { challengeId, options } = await createPasskeyChallenge(subject);

    await expect(
      confirmWithPasskey({
        subject,
        challengeId,
        authenticationResponse: otherDevice.answer(options.challenge),
        ip: IP,
      }),
    ).rejects.toMatchObject(NOT_CONFIRMED);
  });

  it("refuses an expired challenge", async () => {
    const subject = await seedSubject();
    const device = await addPasskey(subject.userId);
    const { challengeId, options } = await createPasskeyChallenge(subject);

    await db
      .update(identityConfirmations)
      .set({
        expiresAt: new Date(Date.now() - 1000),
      })
      .where(eq(identityConfirmations.id, challengeId));

    await expect(
      confirmWithPasskey({
        subject,
        challengeId,
        authenticationResponse: device.answer(options.challenge),
        ip: IP,
      }),
    ).rejects.toMatchObject(NOT_CONFIRMED);
  });
});

describe("confirmWithEmailCode", () => {
  it("accepts only the newest code, at the session that asked for it, once", async () => {
    const subject = await seedSubject();
    const firstCode = await createEmailCode(subject);
    const code = await createEmailCode(subject);

    if (firstCode !== code) {
      await expect(
        confirmWithEmailCode({ subject, code: firstCode, ip: IP }),
      ).rejects.toMatchObject(NOT_CONFIRMED);
    }

    await expect(
      confirmWithEmailCode({
        subject: { ...subject, sessionId: subject.sessionId + 1 },
        code,
        ip: IP,
      }),
    ).rejects.toMatchObject(NOT_CONFIRMED);

    await confirmWithEmailCode({ subject, code, ip: IP });
    await expect(confirmWithEmailCode({ subject, code, ip: IP })).rejects.toMatchObject(
      NOT_CONFIRMED,
    );
  });

  it("refuses an expired code", async () => {
    const subject = await seedSubject();
    const code = await createEmailCode(subject);

    await db
      .update(identityConfirmations)
      .set({
        expiresAt: new Date(Date.now() - 1000),
      })
      .where(eq(identityConfirmations.userId, subject.userId));

    await expect(confirmWithEmailCode({ subject, code, ip: IP })).rejects.toMatchObject(
      NOT_CONFIRMED,
    );
  });
});

describe("assertMayProveByEmail", () => {
  it("allows an emailed code only to someone with nothing stronger", async () => {
    const { userId } = await seedSubject();

    await expect(assertMayProveByEmail(userId)).rejects.toMatchObject({
      code: "EMAIL_CODE_NOT_ALLOWED",
    });

    await removePassword(userId);
    await assertMayProveByEmail(userId);
  });
});

describe("getPasskeyProofSubject", () => {
  it("refuses a session of a day old, which Better Auth would refuse at the end", () => {
    const createdAt = new Date("2027-01-01T12:00:00Z");
    const session = { id: 7, createdAt };

    expect(
      getPasskeyProofSubject({ id: 3 }, session, new Date("2027-01-02T11:59:59Z")),
    ).toMatchObject({ userId: 3, sessionId: 7 });
    expect(() =>
      getPasskeyProofSubject({ id: 3 }, session, new Date("2027-01-02T12:00:00Z")),
    ).toThrow("Sign in again");
  });
});
