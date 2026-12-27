import { findEquipment as findShown, listFiles } from "@graffiti/shared/equipment/equipment.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { categories, events, files } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { findEquipment } from "./find-equipment.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const change = async (userId: number, name: string, input: unknown) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `equipment.${name}`,
    input,
    select: ["id"],
  });

const seedEstate = async () => {
  const { user: admin, team } = await seedUser();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  return { admin, team, council };
};

type Estate = Awaited<ReturnType<typeof seedEstate>>;

const details = {
  name: "Treadmills",
  icon: "treadmill",
  location: "Gym",
  categoryIds: [],
  vendor: "Runwell Example",
  model: "",
  notes: "",
};

const makeItem = (name: string, serialNumber = "") => ({ name, location: "", serialNumber });

const TWO = [makeItem("Treadmill 2", "SN-2"), makeItem("Treadmill 1", "SN-1")];

const addEquipment = async ({ council, team }: Estate, changes: object = {}) => {
  const before = await findEquipment(team.id);

  expect(
    refusalCodeOf(
      await change(council.id, "create", { ...details, count: null, items: TWO, ...changes }),
    ),
  ).toBeNull();

  const added = (await findEquipment(team.id)).find(({ id }) =>
    before.every((other) => other.id !== id),
  );

  if (!added) {
    throw new Error("Nothing was added");
  }

  return added;
};

const read = async (estateId: number, id: string) => {
  const [found] = await findEquipment(estateId, [id]);

  return found;
};

describe("adding equipment", () => {
  it("keeps each one in order with its serial number, and reports it", async () => {
    const estate = await seedEstate();
    const added = await addEquipment(estate);

    expect(added).toMatchObject({ name: "Treadmills", vendor: "Runwell Example", count: null });
    expect(added.items.map(({ name, units }) => [name, units[0].serialNumber])).toEqual([
      ["Treadmill 1", "SN-1"],
      ["Treadmill 2", "SN-2"],
    ]);

    const reported = await db.select().from(events).where(eq(events.estateId, estate.team.id));

    expect(reported.map(({ kind, data, thingId }) => ({ kind, data, thingId }))).toEqual([
      { kind: "equipment.added", data: { title: "Treadmills" }, thingId: added.id },
    ]);
  });

  it("refuses both a number and a list, neither, no name, and an icon there isn't", async () => {
    const { council, team } = await seedEstate();
    const wrong = [
      { count: 3, items: TWO },
      { count: null, items: [] },
      { count: 0, items: [] },
      { count: 3, items: [], name: "  " },
      { count: 3, items: [], icon: "toString" },
    ];

    for (const input of wrong) {
      expect(
        (await change(council.id, "create", { ...details, ...input })).ok,
        JSON.stringify(input),
      ).toBe(false);
    }

    expect(await findEquipment(team.id)).toEqual([]);
  });

  it("lists the ones of a tile that was only a number", async () => {
    const estate = await seedEstate();
    const chairs = await addEquipment(estate, { name: "Lounge chairs", count: 12, items: [] });

    await change(estate.council.id, "addItems", { id: chairs.id, items: TWO });

    const listed = await read(estate.team.id, chairs.id);

    expect(listed.count).toBeNull();
    expect(listed.items).toHaveLength(2);
  });

  it("names the first of a single thing once it has another", async () => {
    const estate = await seedEstate();
    const pump = await addEquipment(estate, { name: "Pump", items: [makeItem("Pump", "P-1")] });

    await change(estate.council.id, "update", { ...details, id: pump.id, name: "Pool pump" });
    await change(estate.council.id, "addItems", { id: pump.id, items: [makeItem("Spare pump")] });

    const { items } = await read(estate.team.id, pump.id);

    expect(items.map(({ name, location }) => ({ name, location }))).toEqual([
      { name: "Pool pump", location: "Gym" },
      { name: "Spare pump", location: "" },
    ]);
  });
});

const seedCategory = async ({ team }: Estate, name: string) => {
  const [category] = await db
    .insert(categories)
    .values({
      estateId: team.id,
      name,
      description: "",
    })
    .returning({
      id: categories.id,
    });

  return category.id;
};

describe("the categories of a tile", () => {
  it("are the ones last picked, without another estate's", async () => {
    const estate = await seedEstate();
    const gym = await seedCategory(estate, "Gym");
    const pool = await seedCategory(estate, "Pool");
    const theirs = await seedCategory(await seedEstate(), "Theirs");
    const added = await addEquipment(estate, { categoryIds: [pool, theirs, gym] });

    expect(added.categories).toEqual([
      { id: gym, name: "Gym" },
      { id: pool, name: "Pool" },
    ]);

    await change(estate.council.id, "update", { ...details, id: added.id, categoryIds: [pool] });

    expect((await read(estate.team.id, added.id)).categories).toEqual([{ id: pool, name: "Pool" }]);
  });
});

describe("replacing one", () => {
  it("keeps the old one's serial number and files, apart from what covers the place", async () => {
    const estate = await seedEstate();
    const added = await addEquipment(estate);
    const [first] = added.items;
    const { id: warranty } = await seedFile({ estateId: estate.team.id, name: "Warranty" });
    const { id: manual } = await seedFile({ estateId: estate.team.id, name: "Manual" });
    const ids = { id: added.id, itemId: first.id };

    await change(estate.council.id, "linkFile", { ...ids, isOnlyThisUnit: true, fileId: warranty });
    await change(estate.council.id, "linkFile", { ...ids, isOnlyThisUnit: false, fileId: manual });
    await change(estate.council.id, "replaceUnit", {
      ...ids,
      serialNumber: "SN-9",
      replacedOn: "2026-03-01",
    });

    const after = await read(estate.team.id, added.id);
    const [now, before] = after.items[0].units;

    expect(now).toMatchObject({
      serialNumber: "SN-9",
      installedOn: "2026-03-01",
      replacedOn: null,
    });
    expect(before).toMatchObject({ serialNumber: "SN-1", replacedOn: "2026-03-01" });
    expect(after.files.map(({ name, unitId }) => ({ name, unitId }))).toEqual([
      { name: "Manual", unitId: null },
      { name: "Warranty", unitId: before.id },
    ]);
  });

  it("refuses a day to come, one before it was put in, and something retired", async () => {
    const { council, team, ...estate } = await seedEstate();
    const added = await addEquipment({ council, team, ...estate });
    const ids = { id: added.id, itemId: added.items[0].id, serialNumber: "" };
    const replace = async (replacedOn: string) =>
      refusalCodeOf(await change(council.id, "replaceUnit", { ...ids, replacedOn }));

    expect(await replace("2999-01-01")).toBe(AppErrorCode.INVALID_REQUEST);
    expect(await replace("2026-03-01")).toBeNull();
    expect(await replace("2026-02-01")).toBe(AppErrorCode.INVALID_REQUEST);

    await change(council.id, "setRetired", { ...ids, isRetired: true });
    expect(await replace("2026-03-02")).toBe(AppErrorCode.INVALID_REQUEST);
  });
});

describe("files about equipment", () => {
  it("shows a tile's on each item, an item's on no other, and none that's in the trash", async () => {
    const estate = await seedEstate();
    const added = await addEquipment(estate);
    const [first, second] = added.items;
    const { id: contract } = await seedFile({
      estateId: estate.team.id,
      name: "Contract",
      signedAt: null,
    });
    const { id: report } = await seedFile({ estateId: estate.team.id, name: "Report" });
    const link = async (itemId: string | null, fileId: string) =>
      await change(estate.council.id, "linkFile", {
        id: added.id,
        itemId,
        isOnlyThisUnit: false,
        fileId,
      });

    await link(null, contract);
    await link(null, contract);
    await link(first.id, report);

    const namesOn = async (id: string) => {
      const found = findShown(await findEquipment(estate.team.id), id);

      return found && listFiles(found).map(({ name }) => name);
    };

    expect(await namesOn(added.id)).toEqual(["Contract", "Report"]);
    expect(await namesOn(first.id)).toEqual(["Contract", "Report"]);
    expect(await namesOn(second.id)).toEqual(["Contract"]);

    await db
      .update(files)
      .set({
        deletedAt: new Date(),
        deletedById: estate.admin.id,
      })
      .where(eq(files.id, contract));
    expect(await namesOn(second.id)).toEqual([]);
    expect(refusalCodeOf(await link(second.id, contract))).toBe(AppErrorCode.NOT_FOUND);
  });

  it("can be taken off, and the file stays", async () => {
    const estate = await seedEstate();
    const added = await addEquipment(estate);
    const { id: fileId } = await seedFile({ estateId: estate.team.id, name: "Contract" });

    await change(estate.council.id, "linkFile", {
      id: added.id,
      itemId: null,
      isOnlyThisUnit: false,
      fileId,
    });

    const [{ id: linkId }] = (await read(estate.team.id, added.id)).files;

    await change(estate.council.id, "unlinkFile", { id: added.id, linkId });
    expect((await read(estate.team.id, added.id)).files).toEqual([]);
    expect(await db.select().from(files).where(eq(files.id, fileId))).toHaveLength(1);
  });
});

describe("retiring", () => {
  it("keeps a retired item, and can be undone", async () => {
    const estate = await seedEstate();
    const added = await addEquipment(estate);
    const ids = { id: added.id, itemId: added.items[0].id };
    const isRetired = async () =>
      findShown(await findEquipment(estate.team.id), ids.itemId)?.item?.retiredOn !== null;

    await change(estate.council.id, "setRetired", { ...ids, isRetired: true });
    await change(estate.council.id, "setRetired", { ...ids, isRetired: true });
    expect(await isRetired()).toBe(true);

    await change(estate.council.id, "setRetired", { ...ids, isRetired: false });
    expect(await isRetired()).toBe(false);

    const reported = await db.select().from(events).where(eq(events.estateId, estate.team.id));

    expect(reported.map(({ kind }) => kind)).toEqual([
      "equipment.added",
      "equipment.retired",
      "equipment.returned",
    ]);
    expect(reported[1].data).toMatchObject({ itemId: ids.itemId });
  });
});

describe("another estate", () => {
  it("can't see, change or link anything, or have its own file linked", async () => {
    const estate = await seedEstate();
    const other = await seedEstate();
    const added = await addEquipment(estate);
    const theirs = await addEquipment(other);
    const before = await read(estate.team.id, added.id);
    const ids = { id: added.id, itemId: added.items[0].id };
    const { id: ownFile } = await seedFile({ estateId: estate.team.id, name: "Contract" });
    const { id: theirFile } = await seedFile({ estateId: other.team.id, name: "Contract" });

    const attempts: Array<[string, object]> = [
      ["update", { ...details, id: added.id, name: "Taken" }],
      ["addItems", { id: added.id, items: TWO }],
      ["updateItem", { ...ids, ...makeItem("Taken") }],
      ["updateItem", { ...ids, id: theirs.id, ...makeItem("Taken") }],
      ["replaceUnit", { ...ids, serialNumber: "", replacedOn: "2026-01-01" }],
      ["setRetired", { ...ids, isRetired: true }],
      ["setRetired", { id: added.id, itemId: null, isRetired: true }],
      ["linkFile", { id: added.id, itemId: null, isOnlyThisUnit: false, fileId: theirFile }],
      ["linkFile", { id: theirs.id, itemId: null, isOnlyThisUnit: false, fileId: ownFile }],
      ["linkFile", { ...ids, id: theirs.id, isOnlyThisUnit: false, fileId: theirFile }],
      ["unlinkFile", { id: added.id, linkId: "made-up" }],
    ];

    for (const [name, input] of attempts) {
      expect(
        refusalCodeOf(await change(other.council.id, name, input)),
        `${name} ${JSON.stringify(input)}`,
      ).toBe(AppErrorCode.NOT_FOUND);
    }

    expect(await read(estate.team.id, added.id)).toEqual(before);
    expect(await findEquipment(other.team.id, [added.id])).toEqual([]);
    expect((await read(other.team.id, theirs.id)).files).toEqual([]);
  });

  it("can't take a file off with a link's id from elsewhere", async () => {
    const estate = await seedEstate();
    const other = await seedEstate();
    const added = await addEquipment(estate);
    const theirs = await addEquipment(other);

    await change(estate.council.id, "linkFile", {
      id: added.id,
      itemId: null,
      isOnlyThisUnit: false,
      fileId: (await seedFile({ estateId: estate.team.id, name: "Contract" })).id,
    });

    const [{ id: linkId }] = (await read(estate.team.id, added.id)).files;

    await change(other.council.id, "unlinkFile", { id: theirs.id, linkId });
    expect((await read(estate.team.id, added.id)).files).toHaveLength(1);
  });
});
