import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { categories, searchLogs } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { findOrCreateVendor } from "../../tools/vendors/find-or-create-vendor.server";
import { callFateAs, refusalCodeOf } from "../fate/call-fate-as";
import { deleteOldSearchLogs } from "./search-logs";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const log = async (userId: number | null, input: object) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "search.log",
    input: {
      query: "lease",
      resultCount: 2,
      picked: null,
      ...input,
    },
    select: ["id"],
  });

const findLogs = async (estateId: number) =>
  await db.query.searchLogs.findMany({
    where: eq(searchLogs.estateId, estateId),
    orderBy: searchLogs.id,
  });

const findTag = async (estateId: number) => {
  const [tag] = await db.select().from(categories).where(eq(categories.estateId, estateId));

  return { kind: "tag", id: tag.id };
};

describe("search.log", () => {
  it("keeps the words, the count and what was opened, and nothing about who searched", async () => {
    const { user, team } = await seedUser();
    const file = await seedFile({ estateId: team.id, name: "Lease" });

    await log(user.id, { query: " lease ", picked: { kind: "file", id: file.id } });
    await log(user.id, { query: "orchids", resultCount: 0 });

    const kept = { id: expect.any(Number), estateId: team.id, createdAt: expect.any(Date) };

    expect(await findLogs(team.id)).toEqual([
      { ...kept, query: "lease", resultCount: 2, pickedKind: "file", pickedId: file.id },
      { ...kept, query: "orchids", resultCount: 0, pickedKind: null, pickedId: null },
    ]);
  });

  it("keeps a vendor that was opened, and refuses another estate's", async () => {
    const { user, team } = await seedUser();
    const { team: otherTeam } = await seedUser();
    const [mine, theirs] = await db.transaction(
      async (tx) =>
        await Promise.all(
          [team, otherTeam].map(async ({ id }) => await findOrCreateVendor(tx, id, "Up Example")),
        ),
    );

    await log(user.id, { picked: { kind: "vendor", id: mine } });

    expect(refusalCodeOf(await log(user.id, { picked: { kind: "vendor", id: theirs } }))).toBe(
      "NOT_FOUND",
    );
    expect(await findLogs(team.id)).toMatchObject([{ pickedKind: "vendor", pickedId: mine }]);
  });

  it("keeps a tag that was opened, and refuses another estate's", async () => {
    const { user, team } = await seedUser();
    const { team: otherTeam } = await seedUser();
    const mine = await findTag(team.id);

    await log(user.id, { picked: mine });

    expect(refusalCodeOf(await log(user.id, { picked: await findTag(otherTeam.id) }))).toBe(
      "NOT_FOUND",
    );
    expect(await findLogs(team.id)).toMatchObject([{ pickedKind: "tag", pickedId: mine.id }]);
  });

  it("refuses another estate's file, and someone signed out", async () => {
    const { user, team } = await seedUser();
    const { team: otherTeam } = await seedUser();
    const file = await seedFile({ estateId: otherTeam.id, name: "Lease" });

    const picked = { kind: "file", id: file.id };

    expect(refusalCodeOf(await log(user.id, { picked }))).toBe("NOT_FOUND");
    expect(refusalCodeOf(await log(null, {}))).toBe("UNAUTHORIZED");
    expect(await findLogs(team.id)).toEqual([]);
  });
});

describe("deleteOldSearchLogs", () => {
  it("deletes searches past 90 days, up to the limit", async () => {
    const { team } = await seedUser();
    const now = new Date("2026-12-26T00:00:00Z");

    await db.insert(searchLogs).values(
      ["2026-09-25", "2026-09-26", "2026-09-28"].map((day) => ({
        estateId: team.id,
        query: day,
        resultCount: 0,
        createdAt: new Date(`${day}T00:00:00Z`),
      })),
    );

    expect(await deleteOldSearchLogs(now, 1)).toBe(1);
    expect(await deleteOldSearchLogs(now, 10)).toBe(1);
    expect((await findLogs(team.id)).map(({ query }) => query)).toEqual(["2026-09-28"]);
  });
});
