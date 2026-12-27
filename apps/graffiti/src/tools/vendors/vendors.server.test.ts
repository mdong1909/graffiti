import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { CreateVendorInput } from "@graffiti/shared/vendors/inputs.ts";
import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { tenderBids, tenderInvites, tenders } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMembers } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { createEquipment } from "../equipment/change-equipment.server";
import { createIssue } from "../issues/change-issue.server";
import { linkVendor } from "../issues/link-things.server";
import {
  createVendor,
  deleteVendor,
  setVendorArchived,
  updateVendor,
} from "./change-vendor.server";
import { findOrCreateVendor, findVendorChoices } from "./find-or-create-vendor.server";
import { findVendors } from "./find-vendors.server";

beforeAll(createTestDb);

const seedEstate = async () => {
  const { user: admin, team } = await seedUser();
  const [agent] = await seedTeamMembers({
    estateId: team.id,
    members: [
      {
        name: "Agent Example",
        role: EstateMemberRole.AGENT,
      },
    ],
  });

  return { admin, agent, estateId: team.id };
};

const add = async (userId: number, name: string, details: Partial<CreateVendorInput> = {}) =>
  await createVendor(userId, {
    name,
    uen: null,
    categoryIds: [],
    contacts: [],
    ...details,
  });

const read = async (userId: number, estateId: number) =>
  await findVendors({
    estateId,
    viewer: {
      id: userId,
      access: {
        role: EstateMemberRole.AGENT,
        isAdmin: false,
      },
    },
  });

const readOne = async (userId: number, estateId: number, id: string) =>
  (await read(userId, estateId)).find((vendor) => vendor.id === id);

const resolveName = async (estateId: number, name: string) =>
  await db.transaction(async (tx) => await findOrCreateVendor(tx, estateId, name));

const merge = async (userId: number, id: string, mergedId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "vendor.merge",
    input: {
      id,
      mergedId,
    },
    select: ["id"],
  });

const contact = (email: string, name = "") => ({ name, role: "", email, phone: "" });

const contactsFrom = (company: string) =>
  Array.from({ length: 15 }, (_, index) => contact(`${company}-${index}@example.com`));

const seedBid = async (
  { estateId, userId }: { estateId: number; userId: number },
  vendorId: string,
  { isClosed }: { isClosed: boolean },
) => {
  const [tender] = await db
    .insert(tenders)
    .values({
      estateId,
      createdById: userId,
      title: "Lift servicing",
      description: "",
      closesAt: new Date(Date.now() + HOUR),
    })
    .returning();
  const [invite] = await db
    .insert(tenderInvites)
    .values({
      tenderId: tender.id,
      vendorId,
      vendorName: "Up Example",
      email: "up@example.com",
      tokenHash: tender.id,
    })
    .returning();

  await db.insert(tenderBids).values({
    inviteId: invite.id,
    storageKey: tender.id,
    fileName: "price.pdf",
    size: 1,
    uen: "201912345K",
    submittedAt: new Date(Date.now() - HOUR),
  });

  if (isClosed) {
    // The trigger stops anyone moving a deadline into the past.
    await db.execute(sql`ALTER TABLE "Tender" DISABLE TRIGGER "Tender_refuse_change"`);
    await db
      .update(tenders)
      .set({
        closesAt: new Date(Date.now() - 1000),
      })
      .where(eq(tenders.id, tender.id));
    await db.execute(sql`ALTER TABLE "Tender" ENABLE TRIGGER "Tender_refuse_change"`);
  }

  return tender.id;
};

const HOUR = 60 * 60 * 1000;

describe("vendor history", () => {
  it("brings together what other tools link to a vendor", async () => {
    const { admin, estateId } = await seedEstate();

    await seedFile({ estateId, name: "Lift contract", vendor: "Up Example" });
    await createEquipment(admin.id, {
      name: "Lifts",
      icon: "elevator",
      location: "",
      categoryIds: [],
      vendor: "Up Example",
      model: "",
      notes: "",
      count: 2,
      items: [],
    });

    const issueId = await createIssue(admin.id, { title: "Lift stuck" });

    await linkVendor(admin.id, { id: issueId, vendor: "up example" });

    const vendors = await read(admin.id, estateId);

    expect(vendors).toHaveLength(1);
    expect(vendors[0].history.map(({ kind, title }) => `${kind}: ${title}`).sort()).toEqual([
      "contract: Lift contract",
      "equipment: Lifts",
      "issue: #1 Lift stuck",
    ]);
  });

  it("says nothing of a bid's UEN until its tender closes", async () => {
    const { admin, estateId } = await seedEstate();
    const sealed = await add(admin.id, "Sealed Example");
    const closed = await add(admin.id, "Closed Example");
    const owner = { estateId, userId: admin.id };

    await seedBid(owner, sealed, { isClosed: false });
    await seedBid(owner, closed, { isClosed: true });

    expect((await readOne(admin.id, estateId, sealed))?.bidUen).toBeNull();
    expect((await readOne(admin.id, estateId, closed))?.bidUen?.uen).toBe("201912345K");
  });

  it("shows a tender once when two of a vendor's addresses were invited, with the bid one of them sent", async () => {
    const { admin, estateId } = await seedEstate();
    const id = await add(admin.id, "Up Example");
    const tenderId = await seedBid({ estateId, userId: admin.id }, id, { isClosed: false });

    await db.insert(tenderInvites).values({
      tenderId,
      vendorId: id,
      vendorName: "Up Example",
      email: "second@example.com",
      tokenHash: `${tenderId}-second`,
      declinedAt: new Date(),
    });

    const vendor = await readOne(admin.id, estateId, id);

    expect(vendor?.history.map(({ title, status }) => [title, status?.label])).toEqual([
      ["Lift servicing", "Bid sent"],
    ]);
  });

  it("shows another estate nothing", async () => {
    const [mine, theirs] = [await seedEstate(), await seedEstate()];

    await add(theirs.admin.id, "Their Example");

    expect(await read(mine.admin.id, mine.estateId)).toEqual([]);
  });
});

describe("merging vendors", () => {
  it("moves everything, keeps the old name as another name, and drops contacts there twice", async () => {
    const { admin, estateId } = await seedEstate();
    const kept = await add(admin.id, "Runwell", { contacts: [contact("a@example.com")] });
    const merged = await add(admin.id, "Runwell Pte Ltd", {
      uen: "201912345K",
      contacts: [contact("A@example.com"), contact("b@example.com")],
    });
    const issueId = await createIssue(admin.id, { title: "Treadmill" });

    await linkVendor(admin.id, { id: issueId, vendor: "Runwell" });
    await linkVendor(admin.id, { id: issueId, vendor: "Runwell Pte Ltd" });
    await seedFile({ estateId, name: "Warranty", vendor: "Runwell Pte Ltd" });

    expect(await merge(admin.id, kept, merged)).toMatchObject({ ok: true });

    const vendors = await read(admin.id, estateId);

    expect(vendors).toHaveLength(1);
    expect(vendors[0]).toMatchObject({
      id: kept,
      uen: "201912345K",
      aliases: ["Runwell Pte Ltd"],
    });
    expect(vendors[0].contacts.map(({ email }) => email.toLowerCase()).sort()).toEqual([
      "a@example.com",
      "b@example.com",
    ]);
    expect(vendors[0].history.map(({ title }) => title).sort()).toEqual([
      "#1 Treadmill",
      "Warranty",
    ]);
    expect(await resolveName(estateId, "runwell pte ltd")).toBe(kept);
  });

  it("refuses two companies with different UENs", async () => {
    const { admin } = await seedEstate();
    const one = await add(admin.id, "One Example", { uen: "201912345K" });
    const other = await add(admin.id, "Other Example", { uen: "201954321A" });

    expect(refusalCodeOf(await merge(admin.id, one, other))).toBe(AppErrorCode.INVALID_REQUEST);
  });

  it("is for admins, and only for their own estate's vendors", async () => {
    const [mine, theirs] = [await seedEstate(), await seedEstate()];
    const one = await add(mine.admin.id, "One Example");
    const other = await add(mine.admin.id, "Other Example");
    const foreign = await add(theirs.admin.id, "Their Example");

    expect(refusalCodeOf(await merge(mine.agent.id, one, other))).not.toBeNull();
    expect(refusalCodeOf(await merge(mine.admin.id, one, foreign))).not.toBeNull();
    expect(await read(mine.admin.id, mine.estateId)).toHaveLength(2);
    expect(await read(theirs.admin.id, theirs.estateId)).toHaveLength(1);
  });
});

describe("changing a vendor", () => {
  it("refuses a name another vendor has, whatever its case", async () => {
    const { admin } = await seedEstate();

    await add(admin.id, "One Example");

    const other = await add(admin.id, "Other Example");

    await expect(updateVendor(admin.id, { id: other, name: "ONE example" })).rejects.toThrow();
  });

  it("deletes one nothing links to, and only archives one with a history", async () => {
    const { admin, estateId } = await seedEstate();
    const unused = await add(admin.id, "Unused Example");
    const used = await add(admin.id, "Used Example");

    await seedFile({ estateId, name: "Contract", vendor: "Used Example" });
    await deleteVendor(admin.id, unused);
    await expect(deleteVendor(admin.id, used)).rejects.toThrow();
    await setVendorArchived(admin.id, { id: used, isArchived: true });

    expect((await read(admin.id, estateId)).map(({ id }) => id)).toEqual([used]);
    expect(await findVendorChoices(estateId)).toEqual([]);
  });

  it("still saves one with the contacts of two long lists after a merge", async () => {
    const { admin, estateId } = await seedEstate();
    const kept = await add(admin.id, "One Example", { contacts: contactsFrom("one") });
    const merged = await add(admin.id, "Other Example", { contacts: contactsFrom("other") });

    await merge(admin.id, kept, merged);

    const contacts = (await readOne(admin.id, estateId, kept))?.contacts.map(
      ({ name, role, email, phone }) => ({ name, role, email, phone }),
    );
    const saved = await callFateAs(admin.id, {
      kind: "mutation",
      name: "vendor.update",
      input: {
        id: kept,
        name: "Renamed Example",
        contacts,
      },
      select: ["id"],
    });

    expect(contacts).toHaveLength(30);
    expect(saved).toMatchObject({ ok: true });
  });

  it("refuses someone from another estate", async () => {
    const [mine, theirs] = [await seedEstate(), await seedEstate()];
    const id = await add(theirs.admin.id, "Their Example");

    await expect(updateVendor(mine.admin.id, { id, name: "Taken" })).rejects.toThrow();
  });
});

const search = async (userId: number | null, query: string) =>
  await callFateAs(userId, {
    kind: "query",
    name: "vendorSearch",
    args: {
      query,
    },
    select: ["total", "vendors"],
  });

describe("the header's search for vendors", () => {
  it("finds one by its name, UEN, earlier name and contact, and says what matched", async () => {
    const { agent, admin } = await seedEstate();
    const id = await add(admin.id, "Upward Example", {
      uen: "201912345K",
      contacts: [contact("ring@example.com", "Namey McFakerson")],
    });

    await updateVendor(admin.id, { id, name: "Skyward Example" });

    const found = async (words: string) => {
      const result = await search(agent.id, words);

      return result.ok ? result.data : result;
    };
    const vendor = { id, name: "Skyward Example", isArchived: false };

    expect(await found("example sky")).toMatchObject({ vendors: [{ ...vendor, about: "" }] });
    expect(await found("201912345k")).toMatchObject({
      vendors: [{ ...vendor, about: "UEN 201912345K" }],
    });
    expect(await found("upward")).toMatchObject({
      vendors: [{ ...vendor, about: "Also called Upward Example" }],
    });
    expect(await found("namey")).toMatchObject({
      vendors: [{ ...vendor, about: "Namey McFakerson, ring@example.com" }],
    });
    expect(await found("orchids")).toMatchObject({ total: 0, vendors: [] });
  });

  it("puts names before contacts and archived ones last, and counts those past the limit", async () => {
    const { admin } = await seedEstate();
    const archived = await add(admin.id, "Lift A Example");

    await setVendorArchived(admin.id, { id: archived, isArchived: true });
    await add(admin.id, "Aardvark Example", { contacts: [contact("lift@example.com")] });

    for (const name of ["Lift B Example", "Lift C Example"]) {
      await add(admin.id, name);
    }

    const names = ["Lift B Example", "Lift C Example", "Aardvark Example", "Lift A Example"];

    expect(await search(admin.id, "lift")).toMatchObject({
      data: { total: 4, vendors: names.map((name) => ({ name })) },
    });

    await add(admin.id, "Lift D Example");

    expect(await search(admin.id, "lift")).toMatchObject({
      data: { total: 5, vendors: { length: 4 } },
    });
  });

  it("finds nothing of another estate's, and nothing for someone signed out", async () => {
    const [mine, theirs] = [await seedEstate(), await seedEstate()];

    await add(theirs.admin.id, "Their Example");

    expect(await search(mine.admin.id, "their")).toMatchObject({ data: { total: 0 } });
    expect(await search(null, "their")).not.toMatchObject({ data: { total: 1 } });
  });
});

describe("inviting a vendor to a tender", () => {
  it("links the invite to the vendor and keeps its email as a contact", async () => {
    const { admin, estateId } = await seedEstate();
    const id = await add(admin.id, "Up Example");
    const result = await callFateAs(admin.id, {
      kind: "mutation",
      name: "tender.create",
      input: {
        title: "Lift servicing",
        description: "",
        closesAt: new Date(Date.now() + HOUR).toISOString(),
        vendors: [
          {
            name: "Up Example",
            email: "up@example.com",
          },
        ],
      },
      select: ["id"],
    });

    expect(result).toMatchObject({ ok: true });

    const [invite] = await db.select().from(tenderInvites).where(eq(tenderInvites.vendorId, id));

    expect(invite.email).toBe("up@example.com");
    expect((await readOne(admin.id, estateId, id))?.contacts.map(({ email }) => email)).toEqual([
      "up@example.com",
    ]);
  });
});
