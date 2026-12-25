import { describe, expect, it } from "vite-plus/test";

import {
  changeCount,
  readEquipmentForm,
  toCreateInput,
  ZAddItemsFormSchema,
  ZEquipmentFormSchema,
} from "./forms.ts";
import type { EquipmentFormValues, ItemEntry } from "./forms.ts";

const makeEntry = (changes: Partial<ItemEntry> = {}): ItemEntry => ({
  id: "entry",
  name: null,
  location: "",
  serialNumber: "",
  ...changes,
});

const fillIn = (changes: Partial<EquipmentFormValues>): EquipmentFormValues => ({
  ...readEquipmentForm(undefined),
  name: "Pumps",
  ...changes,
});

const listProblems = (values: EquipmentFormValues) =>
  ZEquipmentFormSchema.safeParse(values).error?.issues.map(({ path }) => path.join(".")) ?? [];

describe("ZEquipmentFormSchema", () => {
  it("finds a name that's only spaces and a missing number, each on its field", () => {
    expect(listProblems(fillIn({ name: "  ", count: null }))).toEqual(["name", "count"]);
  });

  it("asks for a name only in the rows that show", () => {
    const items = [makeEntry(), makeEntry({ name: " " }), makeEntry({ name: "" })];

    expect(listProblems(fillIn({ count: 2, items }))).toEqual(["items.1.name"]);
    expect(listProblems(fillIn({ count: 2, items, tellsApart: false }))).toEqual([]);
    expect(listProblems(fillIn({ count: 1, items }))).toEqual([]);
  });
});

describe("ZAddItemsFormSchema", () => {
  it("turns down more than can be added at once", () => {
    expect(ZAddItemsFormSchema.safeParse(changeCount([], 200)).success).toBe(true);
    expect(ZAddItemsFormSchema.safeParse(changeCount([], 201)).success).toBe(false);
  });
});

describe("toCreateInput", () => {
  it("lists each one, only counts them, or makes one item that keeps its row", () => {
    const items = [
      makeEntry({ name: "Main pump", location: "Basement", serialNumber: "SN-9" }),
      makeEntry(),
    ];
    const first = { name: "Main pump", location: "Basement", serialNumber: "SN-9" };

    expect(toCreateInput(fillIn({ count: 2, items }))).toMatchObject({
      count: null,
      items: [first, { name: "Pump 2", location: "", serialNumber: "" }],
    });
    expect(toCreateInput(fillIn({ count: 2, items, tellsApart: false }))).toMatchObject({
      count: 2,
      items: [],
    });
    expect(toCreateInput(fillIn({ count: 1, items }))).toMatchObject({
      location: "Basement",
      count: null,
      items: [first],
    });
  });
});
