import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import {
  categories,
  fileCategories,
  issues,
  issueCategories,
  equipment,
  equipmentCategories,
  vendors,
  vendorCategories,
} from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../fate/call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(async () => {
  await testDb.dispose();
});

const search = async (userId: number | null, query: string, tool?: string, page?: number) =>
  await callFateAs(userId, {
    kind: "query",
    name: "estateSearch",
    args: { query, tool, page },
    select: ["total", "tags", "counts", "hits"],
  });

describe("estateSearch", () => {
  it("keeps exact titles first and pages through records in stable order", async () => {
    const { team, user } = await seedUser();
    await db.insert(issues).values(
      Array.from({ length: 21 }, (_, index) => ({
        estateId: team.id,
        number: index + 1,
        title: index === 20 ? "Pump" : "Pump inspection",
        ownerId: user.id,
        createdAt: new Date(),
        lastUpdateAt: new Date(),
      })),
    );
    expect(await search(user.id, "pump")).toMatchObject({
      ok: true,
      data: {
        total: 21,
        hits: [
          { title: "Pump" },
          ...Array.from({ length: 11 }, () => ({ title: "Pump inspection" })),
        ],
      },
    });
    expect(await search(user.id, "pump", "Issues", 2)).toMatchObject({
      ok: true,
      data: { total: 21, hits: [{ href: "/issues?issue=20" }] },
    });
  });
  it("opens all four tools by local alias and requires every explicit tag", async () => {
    const { user, team } = await seedUser();
    const other = await seedUser();
    const estateId = team.id;
    const [tag, second] = await db
      .insert(categories)
      .values([
        { estateId, name: "Vertical transport", description: "", aliases: ["Hoist"] },
        { estateId, name: "Tested", description: "" },
      ])
      .returning();
    const file = await seedFile({ estateId, name: "001" });
    await db.insert(fileCategories).values({
      fileId: file.id,
      categoryId: tag.id,
      status: "APPLIED",
      setBy: "PERSON",
    });
    const [issue] = await db
      .insert(issues)
      .values({
        estateId,
        ownerId: user.id,
        title: "Door jam",
        number: 42,
        lastUpdateAt: new Date(),
        createdAt: new Date(),
      })
      .returning();
    await db
      .insert(issueCategories)
      .values([tag, second].map(({ id }) => ({ issueId: issue.id, categoryId: id })));
    const [asset] = await db
      .insert(equipment)
      .values({
        estateId,
        name: "Cabin",
        model: "XT-1",
        location: "Block B",
        notes: "",
        icon: "Lift",
        count: 1,
        createdById: user.id,
      })
      .returning();
    await db.insert(equipmentCategories).values({
      equipmentId: asset.id,
      categoryId: tag.id,
    });
    const [vendor] = await db
      .insert(vendors)
      .values({
        estateId,
        name: "Up Example",
        status: "APPROVED",
      })
      .returning();
    await db.insert(vendorCategories).values({
      vendorId: vendor.id,
      categoryId: tag.id,
    });
    expect(await search(user.id, "hoist")).toMatchObject({
      ok: true,
      data: { total: 4, counts: [1, 1, 1, 1, 0, 0], tags: [{ name: tag.name, count: 4 }] },
    });
    expect(await search(user.id, "#hoist", "Equipment")).toMatchObject({
      ok: true,
      data: { total: 1, hits: [{ href: "/equipment?open=" + asset.id }] },
    });
    expect(await search(user.id, "#hoist #tested")).toMatchObject({
      ok: true,
      data: { total: 1, hits: [{ href: "/issues?issue=42" }] },
    });
    expect(await search(other.user.id, "hoist")).toMatchObject({
      ok: true,
      data: { total: 0, counts: [0, 0, 0, 0, 0, 0], tags: [], hits: [] },
    });
    expect(refusalCodeOf(await search(null, "hoist"))).toBe("UNAUTHORIZED");
  });
});
