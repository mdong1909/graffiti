import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { seedNonAdmin } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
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
