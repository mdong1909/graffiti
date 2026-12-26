import { and, eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { verificationTable } from "../../../.void/better-auth-schema";
import { db } from "../../../db/client";
import { accounts, identityConfirmations } from "../../../db/schema/index";
import { seedNonAdmin } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { runJobsInProcess } from "../jobs/run-jobs-in-process";
import { callAuth, cookieOf, sessionEmailOf } from "./call-auth";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const signIn = async (email: string, password: string) =>
  await callAuth("/sign-in/email", { body: { email, password } });

describe("signing in with a password", () => {
  it("opens a session for the right password only", async () => {
    const { user } = await seedNonAdmin();

    const refused = await signIn(user.email, "not-the-password");
    const accepted = await signIn(user.email, "password");

    expect(refused.status).toBe(401);
    expect(await sessionEmailOf(cookieOf(refused))).toBeNull();
    expect(await sessionEmailOf(cookieOf(accepted))).toBe(user.email);
    expect(
      await db.query.identityConfirmations.findMany({
        where: eq(identityConfirmations.userId, user.id),
      }),
    ).toMatchObject([{ purpose: "SIGN_IN", method: "PASSWORD" }]);
  });
});

describe("asking for a link to set a password", () => {
  it("lets someone who has none set one", async () => {
    const { emailsTo } = runJobsInProcess();
    const { user } = await seedNonAdmin();

    await db
      .delete(accounts)
      .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, "credential")));

    const request = await callAuth("/request-password-reset", {
      body: { email: user.email, redirectTo: "/reset-password" },
    });

    expect(request.status).toBe(200);
    expect(emailsTo(user.email)).toMatchObject([{ subject: "Forgot Password?" }]);

    const [reset] = await db
      .select()
      .from(verificationTable)
      .where(
        and(
          eq(verificationTable.value, String(user.id)),
          like(verificationTable.identifier, "reset-password:%"),
        ),
      );

    await callAuth("/reset-password", {
      body: { token: reset.identifier.split(":")[1], newPassword: "Password123#" },
    });

    expect(await sessionEmailOf(cookieOf(await signIn(user.email, "Password123#")))).toBe(
      user.email,
    );
  });
});

describe("Better Auth's own admin endpoints", () => {
  it("are closed, even to an admin", async () => {
    const { user: admin } = await seedUser();
    const cookie = cookieOf(await signIn(admin.email, "password"));

    for (const [path, body] of [
      [
        "/admin/create-user",
        { name: "Uninvited", email: seedTestEmail(), password: "Password123#" },
      ],
      ["/admin/remove-user", { userId: String(admin.id) }],
      ["/admin/ban-user", { userId: String(admin.id) }],
      ["/delete-user", {}],
    ] as const) {
      expect((await callAuth(path, { body, cookie })).status, path).toBe(404);
    }
  });
});
