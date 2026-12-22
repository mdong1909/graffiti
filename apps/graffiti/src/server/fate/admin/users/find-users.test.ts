import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { seedUser } from "../../../../../db/seed/users";
import { createTestDb } from "../../../../../db/testing/test-db";
import { callFateAs } from "../../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

describe("adminUsers", () => {
  it("lists only admins when filtering by the admin role", async () => {
    const { user: admin } = await seedUser({ isAdmin: true });
    const { user: nonAdmin } = await seedUser({ isAdmin: false });

    const countAdmins = async (query: string) =>
      await callFateAs(admin.id, {
        kind: "query",
        name: "adminUsers",
        args: {
          query,
          role: "admin",
        },
        select: ["count"],
      });

    expect(await countAdmins(admin.email)).toMatchObject({ ok: true, data: { count: 1 } });
    expect(await countAdmins(nonAdmin.email)).toMatchObject({ ok: true, data: { count: 0 } });
  });
});
