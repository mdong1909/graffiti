import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { userSecurityAuditLogs } from "../../../db/schema/index";
import { seedInvite } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { assertInvited, onSessionCreated } from "./hooks";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const signInFrom = async (headers: Record<string, string>) => {
  const { user } = await seedUser();

  await onSessionCreated({ userId: String(user.id) }, new Headers(headers));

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

const invite = async (values: { status?: TeamMemberInviteStatus; expiresAt?: Date } = {}) => {
  const { team } = await seedUser();

  return await seedInvite({ email: seedTestEmail(), teamId: team.id, ...values });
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
    { name: "declined", values: { status: TeamMemberInviteStatus.DECLINED } },
    { name: "used", values: { status: TeamMemberInviteStatus.ACCEPTED } },
    { name: "expired", values: { expiresAt: new Date("2020-01-01") } },
  ])("refuses a $name invite", async ({ values }) => {
    const { email } = await invite(values);

    await expect(assertInvited({ email, emailVerified: true })).rejects.toMatchObject(refused);
  });
});
