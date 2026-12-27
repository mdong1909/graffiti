import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { sessions, userSecurityAuditLogs } from "../../../db/schema/index";
import { seedInvite } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { assertInvited, onSessionCreated } from "./hooks";
import { findRecentSignIn } from "./identity-confirmation";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const openSession = async (ctx: Parameters<typeof onSessionCreated>[1]) => {
  const { user } = await seedUser();
  const now = new Date();
  const [session] = await db
    .insert(sessions)
    .values({
      userId: user.id,
      token: crypto.randomUUID(),
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await onSessionCreated({ id: String(session.id), userId: String(user.id) }, ctx);

  return { user, session };
};

const signInFrom = async (headers: Record<string, string>) => {
  const { user } = await openSession({
    headers: new Headers(headers),
    context: { session: null },
  });

  return await db.query.userSecurityAuditLogs.findFirst({
    where: eq(userSecurityAuditLogs.userId, user.id),
    orderBy: desc(userSecurityAuditLogs.id),
    columns: {
      type: true,
      ipAddress: true,
    },
  });
};

describe("onSessionCreated", () => {
  it("records a sign-in under the address Cloudflare saw, not one the client sent", async () => {
    expect(
      await signInFrom({ "cf-connecting-ip": "2001:db8::7", "x-forwarded-for": "198.51.100.1" }),
    ).toEqual({
      type: "SIGN_IN",
      ipAddress: "2001:db8::7",
    });
  });

  it("records no address when none is known", async () => {
    expect(await signInFrom({ "x-forwarded-for": "198.51.100.1" })).toEqual({
      type: "SIGN_IN",
      ipAddress: null,
    });
  });
});

describe("a sign-in that counts as confirming a signature", () => {
  it.each([
    { path: "/sign-in/email", open: null, expected: "PASSWORD" },
    { path: "/two-factor/verify-totp", open: null, expected: "PASSWORD" },
    { path: "/passkey/verify-authentication", open: null, expected: "PASSKEY" },
    // Whoever finds an open session can link a provider of their own.
    { path: "/callback/:id", open: null, expected: undefined },
    { path: "/oauth2/callback/:providerId", open: null, expected: undefined },
    { path: "/verify-email", open: null, expected: undefined },
    // Turning on two-factor may replace a session that has been open for long.
    { path: "/two-factor/verify-totp", open: {}, expected: undefined },
  ])("is $expected for $path with $open open", async ({ path, open, expected }) => {
    const { user, session } = await openSession({ path, context: { session: open } });
    const signIn = await findRecentSignIn(db, { userId: user.id, sessionId: session.id });

    expect(signIn?.method).toBe(expected);
  });
});

const invite = async (values: { status?: EstateMemberInviteStatus; expiresAt?: Date } = {}) => {
  const { team } = await seedUser();

  return await seedInvite({ email: seedTestEmail(), estateId: team.id, ...values });
};

describe("assertInvited", () => {
  const refused = { body: { code: "INVITE_REQUIRED" } };

  it("lets in the invited email, whatever its letter case", async () => {
    const { email } = await invite();

    await expect(
      assertInvited({ email: email.toUpperCase(), emailVerified: true }),
    ).resolves.toBeUndefined();
  });

  it("refuses an email nobody invited, even a tagged form of an invited one", async () => {
    const { email } = await invite();

    for (const other of [seedTestEmail(), email.replace("@", "+other@")]) {
      await expect(assertInvited({ email: other, emailVerified: true })).rejects.toMatchObject(
        refused,
      );
    }
  });

  it.each([
    { name: "declined", values: { status: EstateMemberInviteStatus.DECLINED } },
    { name: "used", values: { status: EstateMemberInviteStatus.ACCEPTED } },
    { name: "expired", values: { expiresAt: new Date("2020-01-01") } },
  ])("refuses a $name invite", async ({ values }) => {
    const { email } = await invite(values);

    await expect(assertInvited({ email, emailVerified: true })).rejects.toMatchObject(refused);
  });
});
