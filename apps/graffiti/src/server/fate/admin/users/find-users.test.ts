import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../../db/client";
import { estateMembers, users } from "../../../../../db/schema/index";
import { seedNonAdmin, seedTeamMember } from "../../../../../db/seed/teams";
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
  it("lists only admins when filtering by admin", async () => {
    const { user: admin } = await seedUser();
    const { user: nonAdmin } = await seedNonAdmin();

    const countAdmins = async (query: string) =>
      await callFateAs(admin.id, {
        kind: "query",
        name: "adminUsers",
        args: {
          query,
          isAdmin: true,
        },
        select: ["count"],
      });

    expect(await countAdmins(admin.email)).toMatchObject({ ok: true, data: { count: 1 } });
    expect(await countAdmins(nonAdmin.email)).toMatchObject({ ok: true, data: { count: 0 } });
  });

  it("lists members by name, then those who have left", async () => {
    const { user: admin, team } = await seedUser({ name: "Order C" });
    const past = await seedTeamMember({ estateId: team.id, name: "Order A" });

    await seedTeamMember({ estateId: team.id, name: "order b" });
    await db
      .update(estateMembers)
      .set({
        endedAt: new Date("2026-03-02T04:00:00Z"),
      })
      .where(eq(estateMembers.userId, past.id));

    const result = await callFateAs(admin.id, {
      kind: "query",
      name: "adminUsers",
      args: {
        query: "order ",
      },
      select: ["users.id", "users.name"],
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        users: {
          items: [
            { node: { name: "order b" } },
            { node: { name: "Order C" } },
            { node: { name: "Order A" } },
          ],
        },
      },
    });
  });

  it("gives the last page that has anyone when asked for one past it", async () => {
    const { user: admin, team } = await seedUser({ name: "Paged A" });

    await seedTeamMember({ estateId: team.id, name: "Paged B" });

    const findPage = async (query: string) =>
      await callFateAs(admin.id, {
        kind: "query",
        name: "adminUsers",
        args: {
          query,
          page: 3,
          perPage: 1,
        },
        select: ["count", "currentPage", "users.id", "users.name"],
      });

    expect(await findPage("Paged ")).toMatchObject({
      ok: true,
      data: {
        count: 2,
        currentPage: 2,
        users: {
          items: [{ node: { name: "Paged B" } }],
        },
      },
    });
    expect(await findPage("Paged Nobody")).toMatchObject({
      ok: true,
      data: {
        count: 0,
        currentPage: 1,
      },
    });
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
