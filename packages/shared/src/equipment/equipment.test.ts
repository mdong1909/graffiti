import { describe, expect, it } from "vite-plus/test";

import {
  countEquipment,
  describeEquipment,
  findEquipment,
  listItems,
  sortEquipment,
  suggestItemName,
} from "./equipment.ts";
import type { Equipment, EquipmentItem } from "./equipment.ts";

const makeItem = (id: string, changes: Partial<EquipmentItem> = {}): EquipmentItem => ({
  id,
  name: id,
  location: "",
  retiredOn: null,
  units: [{ id: `${id}-now`, serialNumber: `SN-${id}`, installedOn: null, replacedOn: null }],
  ...changes,
});

const makeEquipment = (changes: Partial<Equipment> = {}): Equipment => ({
  id: "tile",
  name: "Treadmills",
  icon: "treadmill",
  location: "Gym",
  categories: [],
  vendor: "Runwell Example",
  vendorId: "runwell",
  model: "",
  notes: "",
  count: null,
  retiredOn: null,
  items: [makeItem("one"), makeItem("two")],
  files: [],
  ...changes,
});

describe("countEquipment", () => {
  it("counts the items in use, or takes the number of ones nobody tells apart", () => {
    const items = [makeItem("one", { retiredOn: "2026-01-01" }), makeItem("two"), makeItem("six")];

    expect(countEquipment(makeEquipment({ items }))).toBe(2);
    expect(countEquipment(makeEquipment({ count: 12, items: [] }))).toBe(12);
  });
});

describe("describeEquipment", () => {
  it("leaves the number out for a single thing", () => {
    expect(describeEquipment(makeEquipment())).toBe("2 · Gym");
    expect(describeEquipment(makeEquipment({ items: [makeItem("one")] }))).toBe("Gym");
    expect(describeEquipment(makeEquipment({ count: 12, items: [], location: "" }))).toBe("12");
  });
});

describe("listItems", () => {
  it("puts retired ones last, and doesn't show a single thing's own item", () => {
    const items = [makeItem("one", { retiredOn: "2026-01-01" }), makeItem("two")];

    expect(listItems(makeEquipment({ items })).map(({ id }) => id)).toEqual(["two", "one"]);
    expect(listItems(makeEquipment({ items: [makeItem("one")] }))).toEqual([]);
  });
});

describe("findEquipment", () => {
  it("opens an item, or the tile when it's a single thing's own", () => {
    const single = makeEquipment({ id: "single", items: [makeItem("only")] });
    const everything = [makeEquipment(), single];

    expect(findEquipment(everything, "two")?.item?.id).toBe("two");
    expect(findEquipment(everything, "only")).toEqual({ equipment: single, item: null });
    expect(findEquipment(everything, "gone")).toBeNull();
  });
});

describe("sortEquipment", () => {
  it("goes by place, from A to Z within one, with the ones without a place last", () => {
    const everything = [
      makeEquipment({ id: "bench", location: "Gym" }),
      makeEquipment({ id: "chairs", location: "" }),
      makeEquipment({ id: "pumps", location: "Basement 10" }),
      makeEquipment({ id: "tanks", location: "Basement 2" }),
      makeEquipment({ id: "treadmills", location: "gym" }),
    ];

    expect(sortEquipment(everything, "location").map(({ id }) => id)).toEqual([
      "tanks",
      "pumps",
      "bench",
      "treadmills",
      "chairs",
    ]);
  });
});

describe("suggestItemName", () => {
  it("numbers one of them", () => {
    expect(suggestItemName("Treadmills", 4)).toBe("Treadmill 4");
    expect(suggestItemName("Batteries", 1)).toBe("Battery 1");
    expect(suggestItemName("Rowing press", 2)).toBe("Rowing press 2");
    expect(suggestItemName("  ", 1)).toBe("1");
  });
});
