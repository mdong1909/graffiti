import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { parseMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { categories, events, feedPosts, tagDecisions } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { getTeamSession } from "../../server/team/get-active-team";
import { addItems, createEquipment, setRetired } from "../equipment/change-equipment.server";
import { findEquipmentForMap } from "../equipment/find-equipment-for-map.server";
import { findMap, findMappedEquipment } from "./find-map.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const EXAMPLE = JSON.stringify(exampleEstate);
const NO_PINS = JSON.stringify({ ...exampleEstate, markers: [] });

const change = async (userId: number, name: string, input: unknown) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `estateMap.${name}`,
    input,
    select: ["id"],
  });

const seedEstate = async (file = EXAMPLE) => {
  const { user: admin, team } = await seedUser();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  await change(admin.id, "import", { file });

  return { admin, team, council };
};

const readEstate = async (estateId: number) => {
  const map = await findMap(estateId);
  const { estate, problems } = parseMapFile(map?.file ?? "");

  if (!estate) {
    throw new Error(`The saved map can't be read: ${problems[0]}`);
  }

  return estate;
};

const makeNote = (changes: object = {}) => ({
  id: generateDatabaseId("map_pin"),
  kind: "note",
  note: "Pump cover is loose",
  floorId: "ground",
  at: [430, 276],
  placeId: "main-pool",
  ...changes,
});

describe("importing the map", () => {
  it("saves the drawing and what's on it, unlocks the tool, and reports it", async () => {
    const { admin, team } = await seedEstate();
    const { markers, ...drawing } = await readEstate(team.id);

    expect(await getTeamSession(admin.id)).toMatchObject({ hasMap: true });

    expect(drawing).toEqual(parseDrawing(EXAMPLE));
    expect(markers).toHaveLength(exampleEstate.markers.length);

    const reported = await db.select().from(events).where(eq(events.estateId, team.id));

    expect(reported.map(({ kind, data }) => ({ kind, data }))).toEqual([
      { kind: "map.imported", data: { title: "Kestrel Gardens map" } },
    ]);
    expect(await db.$count(feedPosts, eq(feedPosts.estateId, team.id))).toBe(0);
  });

  it("is only for admins", async () => {
    const { team } = await seedUser();
    const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });

    expect(refusalCodeOf(await change(agent.id, "import", { file: EXAMPLE }))).toBe(
      AppErrorCode.UNAUTHORIZED,
    );
    expect(await findMap(team.id)).toBeNull();
  });

  it("refuses a file with a mistake and keeps the map there was", async () => {
    const { admin, team } = await seedEstate();
    const before = await findMap(team.id);

    expect(
      refusalCodeOf(
        await change(admin.id, "import", {
          file: JSON.stringify({ ...exampleEstate, floors: [] }),
        }),
      ),
    ).toBe(AppErrorCode.INVALID_REQUEST);
    expect(await findMap(team.id)).toEqual(before);
  });

  it("refuses a map that its longer ids would make too large to import again", async () => {
    const { user: admin, team } = await seedUser();
    const markers = Array.from({ length: 900 }, (_, index) => ({
      id: `${index}`,
      kind: "note",
      floorId: "ground",
      at: [1, 1],
      note: "a".repeat(465),
    }));
    const file = JSON.stringify({ ...exampleEstate, markers });

    expect(file.length).toBeLessThan(500 * 1024);
    expect(refusalCodeOf(await change(admin.id, "import", { file }))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
    expect(await findMap(team.id)).toBeNull();
  });

  it("takes the largest map there can be, however much of it has to be quoted", async () => {
    const { user: admin, team } = await seedUser();
    const markers = Array.from({ length: 440 }, () => makeNote({ note: '"'.repeat(500) }));
    const file = JSON.stringify({ ...exampleEstate, markers });

    expect(file.length).toBeGreaterThan(480 * 1024);
    expect(refusalCodeOf(await change(admin.id, "import", { file }))).toBeNull();
    expect((await readEstate(team.id)).markers).toHaveLength(440);
  });

  it("discards decisions for removed places while keeping tags on surviving map IDs", async () => {
    const { admin, team } = await seedEstate(NO_PINS);
    const [tag] = await db
      .insert(categories)
      .values({
        estateId: team.id,
        name: "Walkthrough",
        description: "",
      })
      .returning();
    const tower = exampleEstate.towers[0].id;
    for (const recordId of ["main-pool", tower]) {
      expect(
        await callFateAs(admin.id, {
          kind: "mutation",
          name: "recordTags.change",
          input: { kind: "Map", recordId, categoryId: tag.id, applied: true },
          select: ["id"],
        }),
      ).toMatchObject({ ok: true });
    }
    await change(admin.id, "import", {
      file: JSON.stringify({ ...exampleEstate, markers: [], places: [] }),
    });
    await change(admin.id, "import", { file: NO_PINS });
    expect(
      await callFateAs(admin.id, {
        kind: "query",
        name: "estateSearch",
        args: { query: "#Walkthrough" },
        select: ["hits", "counts"],
      }),
    ).toMatchObject({
      data: {
        hits: [{ href: "/map?open=" + encodeURIComponent(tower) }],
        counts: [0, 0, 0, 0, 0, 1],
      },
    });
  });

  it("keeps the notes people added when the map is replaced, without a place that's gone", async () => {
    const { admin, team } = await seedEstate(JSON.stringify({ ...exampleEstate, markers: [] }));
    const note = makeNote();

    await change(admin.id, "addPin", note);
    await change(admin.id, "import", {
      file: JSON.stringify({
        ...exampleEstate,
        name: "Kestrel Gardens 2",
        places: [],
        markers: [],
      }),
    });

    const estate = await readEstate(team.id);

    expect(estate.name).toBe("Kestrel Gardens 2");
    expect(estate.markers).toEqual([
      { id: note.id, kind: "note", note: note.note, floorId: "ground", at: [430, 276] },
    ]);
  });

  it("refuses to leave out a floor that has something on it", async () => {
    const { admin, team } = await seedEstate();
    const [ground] = exampleEstate.floors;
    const file = JSON.stringify({ ...exampleEstate, floors: [ground], places: [], markers: [] });

    expect(refusalCodeOf(await change(admin.id, "import", { file }))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
    expect((await readEstate(team.id)).floors).toHaveLength(2);
  });
});

describe("notes and cameras", () => {
  it("can be added, changed and removed by a council member", async () => {
    const { team, council } = await seedEstate(JSON.stringify({ ...exampleEstate, markers: [] }));
    const note = makeNote();

    await change(council.id, "addPin", note);
    await change(council.id, "addPin", note);
    expect((await readEstate(team.id)).markers).toEqual([note]);

    const camera = {
      id: note.id,
      kind: "camera",
      name: "Pool camera",
      floorId: "ground",
      at: [10.5, 20],
      facing: 90,
    };

    await change(council.id, "updatePin", camera);
    expect((await readEstate(team.id)).markers).toEqual([camera]);

    await change(council.id, "removePin", { id: note.id });
    expect((await readEstate(team.id)).markers).toEqual([]);
  });

  it("refuses one that is empty, off the map, or at a level its tower doesn't have", async () => {
    const { council } = await seedEstate();
    const wrong = [
      { note: "  " },
      { floorId: "roof" },
      { placeId: "nowhere" },
      { placeId: "tower-1", level: 99 },
      { kind: "camera", note: "No name" },
      { id: "made-up" },
    ];

    for (const changes of wrong) {
      expect(
        (await change(council.id, "addPin", makeNote(changes))).ok,
        JSON.stringify(changes),
      ).toBe(false);
    }
  });

  it("can't be changed, removed or taken over by another estate", async () => {
    const { council, team } = await seedEstate();
    const other = await seedEstate();
    const note = makeNote();

    await change(council.id, "addPin", note);

    const before = await findMap(team.id);

    for (const name of ["addPin", "updatePin"]) {
      expect(refusalCodeOf(await change(other.admin.id, name, { ...note, note: "Taken" }))).toBe(
        AppErrorCode.NOT_FOUND,
      );
    }

    await change(other.admin.id, "removePin", { id: note.id });
    expect(await findMap(team.id)).toEqual(before);
  });

  it("aren't put back by someone changing one that was removed", async () => {
    const { council, team } = await seedEstate(JSON.stringify({ ...exampleEstate, markers: [] }));

    expect(refusalCodeOf(await change(council.id, "updatePin", makeNote()))).toBe(
      AppErrorCode.NOT_FOUND,
    );
    expect((await readEstate(team.id)).markers).toEqual([]);
  });
});

const addEquipment = async (userId: number, changes: object = {}) => {
  const id = await createEquipment(userId, {
    name: "Lifts",
    icon: "elevator",
    location: "Every block",
    categoryIds: [],
    vendor: null,
    model: "",
    notes: "",
    count: null,
    items: ["Lift 1", "Lift 2"].map((name) => ({ name, location: "", serialNumber: "" })),
    ...changes,
  });

  return id;
};

const findId = async (estateId: number, name: string) => {
  const found = (await findEquipmentForMap(estateId)).find((each) => each.name === name);

  if (!found) {
    throw new Error(`There's no ${name}`);
  }

  return found.id;
};

const makePin = (equipmentId: string, changes: object = {}) =>
  makeNote({ kind: "equipment", note: undefined, equipmentId, ...changes });

describe("equipment", () => {
  it("follows the current equipment only, retaining manual additions and exclusions until reset", async () => {
    const { admin, team } = await seedEstate(NO_PINS);
    const [lift, manual] = await db
      .insert(categories)
      .values(
        ["Vertical transport", "Inspection"].map((name) => ({
          estateId: team.id,
          name,
          aliases: name === "Vertical transport" ? ["Hoist"] : [],
          description: "",
        })),
      )
      .returning();
    await addEquipment(admin.id, { categoryIds: [lift.id] });
    const chairs = await addEquipment(admin.id, { name: "Chairs", count: 3, items: [] });
    const pin = makePin(await findId(team.id, "Lift 1"));
    await change(admin.id, "addPin", pin);
    const search = async (query: string) =>
      await callFateAs(admin.id, {
        kind: "query",
        name: "estateSearch",
        args: { query, tool: "Map" },
        select: ["hits", "total"],
      });
    const decide = async (categoryId: string, applied: boolean | null) =>
      await callFateAs(admin.id, {
        kind: "mutation",
        name: "recordTags.change",
        input: { kind: "Map", recordId: pin.id, categoryId, applied },
        select: ["choices"],
      });
    expect(await search("#Hoist")).toMatchObject({
      data: { hits: [{ href: "/map?open=" + pin.id }] },
    });
    expect(await decide(manual.id, true)).toMatchObject({ ok: true });
    expect(await search("#Hoist #Inspection")).toMatchObject({ data: { total: 1 } });
    await change(admin.id, "updatePin", { ...pin, equipmentId: chairs });
    expect(await search("#Hoist")).toMatchObject({ data: { total: 0 } });
    expect(await search("#Inspection")).toMatchObject({ data: { total: 1 } });
    await change(admin.id, "updatePin", pin);
    await decide(lift.id, false);
    await change(admin.id, "updatePin", { ...pin, equipmentId: chairs });
    await change(admin.id, "updatePin", pin);
    expect(await search("#Hoist")).toMatchObject({ data: { total: 0 } });
    await decide(lift.id, null);
    expect(await search("#Hoist")).toMatchObject({ data: { total: 1 } });
    await change(admin.id, "removePin", { id: pin.id });
    expect(await db.select().from(tagDecisions).where(eq(tagDecisions.recordId, pin.id))).toEqual(
      [],
    );
  });

  it("goes on the map as an item or a whole tile, and Equipment knows which are there", async () => {
    const { admin, council, team } = await seedEstate(NO_PINS);

    await addEquipment(admin.id);

    const chairs = await addEquipment(admin.id, { name: "Chairs", count: 12, items: [] });
    const lift = await findId(team.id, "Lift 1");

    await change(council.id, "addPin", makePin(lift));
    await change(council.id, "addPin", makePin(chairs));

    expect((await readEstate(team.id)).markers.map(({ equipmentId }) => equipmentId)).toEqual([
      lift,
      chairs,
    ]);
    expect(await findMappedEquipment(team.id)).toEqual([lift, chairs]);
  });

  it("is on the map once", async () => {
    const { admin, team } = await seedEstate(NO_PINS);

    await addEquipment(admin.id);

    const [one, two] = [await findId(team.id, "Lift 1"), await findId(team.id, "Lift 2")];
    const second = makePin(two);

    await change(admin.id, "addPin", makePin(one));
    await change(admin.id, "addPin", second);

    for (const [name, pin] of [
      ["addPin", makePin(one)],
      ["updatePin", { ...second, equipmentId: one }],
    ] as const) {
      expect(refusalCodeOf(await change(admin.id, name, pin))).toBe(AppErrorCode.INVALID_REQUEST);
    }

    expect(await findMappedEquipment(team.id)).toEqual([one, two]);
  });

  it("can't be placed once it's retired or told apart, but what's there can still be moved", async () => {
    const { admin, team } = await seedEstate(NO_PINS);
    const lifts = await addEquipment(admin.id);
    const chairs = await addEquipment(admin.id, { name: "Chairs", count: 2, items: [] });
    const [one, two] = [await findId(team.id, "Lift 1"), await findId(team.id, "Lift 2")];
    const pin = makePin(one);

    await change(admin.id, "addPin", pin);
    await setRetired(admin.id, { id: lifts, itemId: null, isRetired: true });
    await addItems(admin.id, {
      id: chairs,
      items: [{ name: "Chair 1", location: "", serialNumber: "" }],
    });

    for (const id of [two, chairs]) {
      expect(refusalCodeOf(await change(admin.id, "addPin", makePin(id)))).toBe(
        AppErrorCode.INVALID_REQUEST,
      );
    }

    await change(admin.id, "updatePin", { ...pin, at: [100, 120] });
    expect((await readEstate(team.id)).markers).toMatchObject([
      { equipmentId: one, at: [100, 120] },
    ]);
  });

  it("can't be another estate's, by a pin or a map file", async () => {
    const { admin, team } = await seedEstate(NO_PINS);
    const other = await seedEstate(NO_PINS);

    await addEquipment(other.admin.id);

    const pin = makePin(await findId(other.team.id, "Lift 1"));
    const file = JSON.stringify({ ...exampleEstate, markers: [pin] });

    expect(refusalCodeOf(await change(admin.id, "addPin", pin))).toBe(AppErrorCode.INVALID_REQUEST);
    expect(refusalCodeOf(await change(admin.id, "import", { file }))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
    expect((await readEstate(team.id)).markers).toEqual([]);
  });

  it("comes back from a downloaded map file once the map has no pins", async () => {
    const { admin, team } = await seedEstate(NO_PINS);

    await addEquipment(admin.id);

    const lift = await findId(team.id, "Lift 1");
    const pin = makePin(lift);

    await change(admin.id, "addPin", pin);

    const file = (await findMap(team.id))?.file;

    await change(admin.id, "removePin", { id: pin.id });
    expect(await findMappedEquipment(team.id)).toEqual([]);

    await change(admin.id, "import", { file });
    expect(await findMappedEquipment(team.id)).toEqual([lift]);
  });
});

const read = async (userId: number) =>
  await callFateAs(userId, {
    kind: "query",
    name: "estateMap",
    select: ["id"],
  });

describe("reading the map", () => {
  it("gives each estate its own, and none before it's imported", async () => {
    const { council, team } = await seedEstate();
    const { user: newcomer } = await seedUser();
    const map = await findMap(team.id);

    expect(await read(council.id)).toMatchObject({ ok: true, data: { id: map?.id } });
    expect(await read(newcomer.id)).toMatchObject({ ok: true, data: null });
  });
});

const parseDrawing = (file: string) => {
  const { estate } = parseMapFile(file);

  if (!estate) {
    throw new Error("The example can't be read");
  }

  const { markers: _, ...drawing } = estate;

  return drawing;
};
