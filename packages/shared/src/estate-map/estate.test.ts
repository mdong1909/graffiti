import { describe, expect, it } from "vite-plus/test";

import { describeMarker, findSpot, listEquipmentToAdd, listPoints } from "./estate.ts";
import type { Estate } from "./map-file.ts";
import type { Shape } from "./shapes.ts";

const drawSquare = (left: number): Array<Shape[number]> => [
  [left, 0],
  [left + 10, 0],
  [left + 10, 10],
  [left, 10],
];

const createFloor = (id: string) => ({
  id,
  name: id,
  outline: drawSquare(0),
  roads: [],
  paths: [],
  bays: [],
  trees: [],
});

const createStack = (number: string, left: number) => ({
  id: `stack-${number}`,
  number,
  typeId: "small",
  firstLevel: 1,
  lastLevel: 9,
  outline: drawSquare(left),
});

/** From left to right: stack 01, the corridor, stack 02, a gap, then the pool. */
const ESTATE: Estate = {
  version: 1,
  name: "Kestrel Gardens",
  homeTypes: [{ id: "small", name: "1-bedroom" }],
  floors: [createFloor("ground"), createFloor("basement")],
  towers: [
    {
      id: "tower-1",
      name: "Tower 1",
      levels: 9,
      cores: [drawSquare(10)],
      stacks: [createStack("01", 0), createStack("02", 20)],
    },
  ],
  places: [{ id: "pool", name: "Pool", kind: "water", floorId: "ground", outline: drawSquare(50) }],
  markers: [],
};

describe("findSpot", () => {
  it("takes the place a new marker is put in", () => {
    expect(findSpot(ESTATE, {}, "ground", [55, 5])).toEqual({ placeId: "pool" });
  });

  it("clears the place of a marker moved onto empty ground", () => {
    expect(findSpot(ESTATE, { placeId: "pool" }, "ground", [45, 5]).placeId).toBeUndefined();
  });

  it("clears the tower and level of a marker moved out of the tower", () => {
    const spot = findSpot(ESTATE, { placeId: "stack-01", level: 4 }, "ground", [45, 5]);

    expect(spot).toEqual({ placeId: undefined, level: undefined });
  });

  it("keeps the level of a marker moved within its tower", () => {
    const marker = { placeId: "stack-01", level: 4 };

    expect(findSpot(ESTATE, marker, "ground", [25, 5])).toEqual({ placeId: "stack-02", level: 4 });
    expect(findSpot(ESTATE, marker, "ground", [15, 5])).toEqual({ placeId: "tower-1", level: 4 });
  });

  it("keeps the whole tower a marker belongs to while it stays inside", () => {
    const marker = { placeId: "tower-1", level: 4 };

    expect(findSpot(ESTATE, marker, "ground", [25, 5])).toEqual(marker);
  });

  it("clears the tower of a marker moved to the floor under it", () => {
    const spot = findSpot(ESTATE, { placeId: "tower-1", level: 4 }, "basement", [15, 5]);

    expect(spot).toEqual({ placeId: undefined, level: undefined });
  });
});

describe("listPoints", () => {
  it("takes in a tower and a marker that are off the floor, so neither is cut off", () => {
    const points = listPoints({
      ...ESTATE,
      markers: [{ id: "gate", kind: "camera", name: "Gate", floorId: "ground", at: [-40, 5] }],
    });

    expect(points).toContainEqual([30, 10]);
    expect(points).toContainEqual([-40, 5]);
  });
});

const POOL = { id: "pool", name: "Pool filter", isOverdue: true };

describe("describeMarker", () => {
  const pin = {
    id: "pin",
    kind: "equipment",
    equipmentId: "pool",
    floorId: "ground",
    at: [0, 0],
  } as const;

  it("takes equipment's name and whether it's overdue from the item", () => {
    expect(describeMarker(pin, [POOL])).toMatchObject({ label: "Pool filter", isOverdue: true });
  });

  it("still names a pin whose item is gone", () => {
    expect(describeMarker(pin, [])).toMatchObject({
      label: "Equipment that isn’t listed any more",
      isOverdue: false,
    });
  });
});

describe("listEquipmentToAdd", () => {
  it("leaves out what is on the map, except the item being changed", () => {
    const items = [POOL, { id: "gate", name: "Gate", isOverdue: false }];
    const placed = [{ equipmentId: "pool" }];

    expect(listEquipmentToAdd(items, placed, undefined)).toEqual([items[1]]);
    expect(listEquipmentToAdd(items, placed, "pool")).toEqual(items);
  });
});
