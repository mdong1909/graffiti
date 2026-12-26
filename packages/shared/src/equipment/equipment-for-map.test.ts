import { describe, expect, it } from "vite-plus/test";

import { listEquipmentForMap } from "./equipment-for-map.ts";

const TILE = { icon: "treadmill", location: "Gym", count: null, retiredOn: null };

const makeItem = (id: string, name: string, changes: object = {}) => ({
  id,
  name,
  location: "",
  retiredOn: null,
  ...changes,
});

const listOffered = (tile: Parameters<typeof listEquipmentForMap>[0][number]) =>
  listEquipmentForMap([tile]).flatMap(({ id, name, summary, isPast }) =>
    isPast ? [] : [{ id, name, summary }],
  );

describe("listEquipmentForMap", () => {
  it("offers each of several things, in order and with what it's one of", () => {
    const items = [
      makeItem("t10", "Treadmill 10"),
      makeItem("t2", "Treadmill 2", { location: "By the door" }),
    ];

    expect(listOffered({ ...TILE, id: "all", name: "Treadmills", items })).toEqual([
      { id: "t2", name: "Treadmill 2", summary: "Treadmills · By the door" },
      { id: "t10", name: "Treadmill 10", summary: "Treadmills · Gym" },
    ]);
  });

  it("offers a single thing by its item, under the tile's name", () => {
    const items = [makeItem("only", "Filter")];

    expect(listOffered({ ...TILE, id: "tile", name: "Pool filter", items })).toEqual([
      { id: "only", name: "Pool filter", summary: "Gym" },
    ]);
  });

  it("offers things that are only counted as one", () => {
    expect(listOffered({ ...TILE, id: "chairs", name: "Chairs", count: 12, items: [] })).toEqual([
      { id: "chairs", name: "Chairs", summary: "12 · Gym" },
    ]);
  });

  it("still names what's retired, without offering it", () => {
    const items = [makeItem("only", "Pump", { retiredOn: "2026-01-02" })];

    expect(listEquipmentForMap([{ ...TILE, id: "tile", name: "Pump", items }])).toContainEqual({
      id: "only",
      name: "Pump",
      icon: "treadmill",
      summary: "Retired · Gym",
      isPast: true,
    });
  });
});
