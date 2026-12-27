import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { tagVersion } from "@graffiti/shared/tags/administration.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import {
  categories,
  estateMaps,
  tagDecisions,
  tenders,
  tenderInvites,
  tenderBids,
  files,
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
    const { user, other, tag, asset } = await seedTaggedRecords();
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
  it("merges all six tools, retains the old alias and counts a shared issue once", async () => {
    const { user, estateId, tag, second } = await seedTaggedRecords();
    const tender = await addTender(estateId, user.id);
    await callFateAs(user.id, {
      kind: "mutation",
      name: "estateMap.import",
      input: { file: JSON.stringify({ ...exampleEstate, markers: [] }) },
      select: ["id"],
    });
    const [map] = await db.select().from(estateMaps).where(eq(estateMaps.estateId, estateId));
    await db.insert(tagDecisions).values([
      {
        estateId,
        kind: "Map",
        mapId: map.id,
        recordId: map.drawing.places[0].id,
        applied: true,
        categoryId: tag.id,
      },
      {
        estateId,
        kind: "Tenders",
        tenderId: tender.id,
        recordId: tender.id,
        applied: true,
        categoryId: tag.id,
      },
    ]);
    expect(
      await callFateAs(user.id, {
        kind: "mutation",
        name: "category.merge",
        input: {
          from: tag.id,
          to: second.id,
          sourceVersion: tagVersion(tag),
          targetVersion: tagVersion(second),
        },
        select: ["id"],
      }),
    ).toMatchObject({ ok: true });
    for (const query of ["#hoist", "#tested"]) {
      expect(await search(user.id, query)).toMatchObject({
        data: { total: 6, counts: [1, 1, 1, 1, 1, 1] },
      });
    }
    expect(await overview(user.id)).toMatchObject({
      data: { usage: expect.arrayContaining([{ id: second.id, total: 6 }]) },
    });
  });

  it("keeps deleted files and tender bids out of counts, examples and shell search", async () => {
    const { user, estateId, tag, vendor } = await seedTaggedRecords();
    const tender = await addTender(estateId, user.id);
    const [invite] = await db
      .insert(tenderInvites)
      .values({
        tenderId: tender.id,
        vendorId: vendor.id,
        vendorName: vendor.name,
        email: "up@example.com",
        tokenHash: tender.id,
      })
      .returning();
    const [bid] = await db
      .insert(tenderBids)
      .values({
        inviteId: invite.id,
        storageKey: tender.id,
        fileName: "price.pdf",
        size: 1,
        uen: "201912345K",
        submittedAt: new Date(),
      })
      .returning();
    for (const changes of [{ bidId: bid.id }, { deletedAt: new Date(), deletedById: user.id }]) {
      const file = await seedFile({ estateId, name: "Hidden", signedAt: null });
      await db.update(files).set(changes).where(eq(files.id, file.id));
      await db.insert(fileCategories).values({
        fileId: file.id,
        categoryId: tag.id,
        status: "APPLIED",
        setBy: "PERSON",
        example: "Hidden submission",
      });
    }
    expect(await overview(user.id)).toMatchObject({
      data: { reviewed: 0, usage: expect.arrayContaining([{ id: tag.id, total: 4 }]) },
    });
    expect(await search(user.id, "#hoist", "Files")).toMatchObject({ data: { total: 1 } });
  });

  it("denies anonymous usage queries and isolates another estate's counts", async () => {
    const { other, tag } = await seedTaggedRecords();
    expect(refusalCodeOf(await overview(null))).toBe("UNAUTHORIZED");
    expect(await overview(other.user.id)).toMatchObject({
      ok: true,
      data: { usage: expect.not.arrayContaining([expect.objectContaining({ id: tag.id })]) },
    });
  });
});

const overview = async (userId: number | null) =>
  await callFateAs(userId, { kind: "query", name: "tagOverview", select: ["usage", "reviewed"] });

const addTender = async (estateId: number, createdById: number) => {
  const [tender] = await db
    .insert(tenders)
    .values({
      estateId,
      createdById,
      title: "Service renewal",
      description: "",
      closesAt: new Date(Date.now() + 3_600_000),
    })
    .returning();
  return tender;
};

const seedTaggedRecords = async () => {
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
  return { user, other, estateId, tag, second, asset, vendor };
};
