import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../../db/client";
import { users } from "../../../../../db/schema/index";
import { seedNonAdmin } from "../../../../../db/seed/teams";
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
    const { user: admin } = await seedUser();
    const { user: nonAdmin } = await seedNonAdmin();

    const countAdmins = async (query: string) =>
      await callFateAs(admin.id, {
        kind: "query",
        name: "adminUsers",
        args: {
          query,
          role: TeamMemberRole.ADMIN,
        },
        select: ["count"],
      });

    expect(await countAdmins(admin.email)).toMatchObject({ ok: true, data: { count: 1 } });
    expect(await countAdmins(nonAdmin.email)).toMatchObject({ ok: true, data: { count: 0 } });
  });

  it("says when each person joined and last signed in, if they have", async () => {
    const { user: admin } = await seedUser();
    const { user: member } = await seedNonAdmin();

    const joinedAt = new Date("2026-03-02T04:00:00Z");

    await db
      .update(users)
      .set({
        createdAt: joinedAt,
        lastSignedIn: null,
      })
      .where(eq(users.id, member.id));

    const result = await callFateAs(admin.id, {
      kind: "query",
      name: "adminUsers",
      args: {
        query: member.email,
      },
      select: ["users.id", "users.createdAt", "users.lastSignedIn"],
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        users: {
          items: [
            {
              node: {
                id: member.id,
                createdAt: "2026-03-02T04:00:00.000Z",
                lastSignedIn: null,
              },
            },
          ],
        },
      },
    });
  });
});
