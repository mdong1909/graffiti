import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { tagVersion } from "@graffiti/shared/tags/administration.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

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
  equipmentItems,
  equipmentUnits,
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
    select: ["total", "tags", "counts", "hits", "goTo"],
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
  it("shows the tag and its records while a # search is half typed", async () => {
    const { user, tag } = await seedTaggedRecords();
    const whole = { total: 4, counts: [1, 1, 1, 1, 0, 0], tags: [{ name: tag.name, count: 4 }] };
    expect(await search(user.id, "#vert")).toMatchObject({ data: whole });
    expect(await search(user.id, "#vertical transport")).toMatchObject({ data: whole });
    expect(await search(user.id, "#hoist #tes")).toMatchObject({
      data: { total: 1, hits: [{ href: "/issues?issue=42" }] },
    });
    expect(await search(user.id, "#vert #nothing")).toMatchObject({ data: { total: 0 } });
  });

  it("puts titles with the word above records that only have its tag", async () => {
    const { user, estateId, tag } = await seedTaggedRecords();
    for (let index = 0; index < 15; index++) {
      const { id } = await seedFile({ estateId, name: `Scan ${index}` });
      await db.insert(fileCategories).values({
        fileId: id,
        categoryId: tag.id,
        status: "APPLIED",
        setBy: "AI",
      });
    }
    await seedFile({ estateId, name: "Transport claim 2026" });
    for (const query of ["transport", "transp"]) {
      const answer = z
        .object({ data: z.object({ hits: z.array(z.object({ title: z.string() })) }) })
        .parse(await search(user.id, query));
      expect(answer.data.hits[0]).toEqual({ title: "Transport claim 2026" });
    }
  });

  it("keeps a tender's inherited tag when a duplicate taken off it is merged in", async () => {
    const { user, estateId } = await seedTaggedRecords();
    const [duplicate, kept] = await db
      .insert(categories)
      .values([
        { estateId, name: "Hoarding", description: "" },
        { estateId, name: "Scaffold", description: "" },
      ])
      .returning();
    const addWithoutDuplicate = async (title: string) => {
      const tender = await addTender(estateId, user.id, title);
      await db.insert(tagDecisions).values({
        estateId,
        kind: "Tenders",
        tenderId: tender.id,
        recordId: tender.id,
        categoryId: duplicate.id,
        applied: false,
      });
    };
    await addWithoutDuplicate("Hoarding and scaffold");
    await addWithoutDuplicate("Hoarding only");
    expect(
      await callFateAs(user.id, {
        kind: "mutation",
        name: "category.merge",
        input: {
          from: duplicate.id,
          to: kept.id,
          sourceVersion: tagVersion(duplicate),
          targetVersion: tagVersion(kept),
        },
        select: ["id"],
      }),
    ).toMatchObject({ ok: true });
    expect(await search(user.id, "#scaffold")).toMatchObject({
      data: { total: 1, hits: [{ title: "Hoarding and scaffold" }] },
    });
  });

  it("goes to the issue a whole search names, and never to another estate's", async () => {
    const { user, other, estateId, issue } = await seedTaggedRecords();
    await db.insert(issues).values({
      estateId,
      number: 142,
      title: "Issue 42 again",
      ownerId: user.id,
      createdAt: new Date(),
      lastUpdateAt: new Date(),
    });

    for (const query of ["#42", "issue 42", "Issue #42"]) {
      expect(await search(user.id, query)).toMatchObject({
        data: { goTo: issue.id },
      });
      expect(await firstHref(user.id, query)).toBe("/issues?issue=42");
      expect(await search(other.user.id, query)).toMatchObject({ data: { goTo: null, hits: [] } });
    }

    for (const query of ["42", "#43", "issue 42 door", "#99999999999"]) {
      expect(await search(user.id, query)).toMatchObject({ data: { goTo: null } });
    }

    await db.insert(categories).values({ estateId, name: "42", description: "" });
    expect(await search(user.id, "#42")).toMatchObject({ data: { goTo: null, total: 0 } });
  });

  it("finds equipment by its vendor, an item's place and a serial number, and says which matched", async () => {
    const { user, asset, vendor } = await seedTaggedRecords();
    const [item] = await db
      .insert(equipmentItems)
      .values({ equipmentId: asset.id, name: "Car 2", location: "North lobby" })
      .returning();
    await db.insert(equipmentItems).values({
      equipmentId: asset.id,
      name: "Car 1",
      location: "Near the northern lobby",
    });
    await db.insert(equipmentUnits).values({ itemId: item.id, serialNumber: "SN-77" });
    await db.update(equipment).set({ vendorId: vendor.id }).where(eq(equipment.id, asset.id));

    for (const [query, matched] of [
      ["sn-77", "SN-77"],
      ["north lobby", "Car 2, North lobby"],
      ["up example", "Up Example"],
    ]) {
      expect(await search(user.id, query, "Equipment")).toMatchObject({
        data: { total: 1, hits: [{ subtitle: `Block B · XT-1 · ${matched}` }] },
      });
    }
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

const firstHref = async (userId: number, query: string) => {
  const answer = z
    .object({ data: z.object({ hits: z.array(z.object({ href: z.string() })) }) })
    .parse(await search(userId, query));

  return answer.data.hits[0]?.href;
};

const overview = async (userId: number | null) =>
  await callFateAs(userId, { kind: "query", name: "tagOverview", select: ["usage", "reviewed"] });

const addTender = async (estateId: number, createdById: number, title = "Service renewal") => {
  const [tender] = await db
    .insert(tenders)
    .values({
      estateId,
      createdById,
      title,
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
  return { user, other, estateId, tag, second, asset, vendor, issue };
};
