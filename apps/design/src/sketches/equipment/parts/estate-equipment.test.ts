import type { FoundEquipment } from "@graffiti/shared/equipment/equipment.ts";
import { describe, expect, it } from "vite-plus/test";

import { ISSUES } from "../../issues/parts/estate-issues";
import { findEquipment, getLastServiced, splitIssues } from "./estate-equipment";

const find = (id: string): FoundEquipment => {
  const found = findEquipment(id);

  if (!found) {
    throw new Error(`No equipment “${id}”`);
  }

  return found;
};

const listOpen = (id: string) => splitIssues(ISSUES, find(id)).open.map(({ number }) => number);

describe("splitIssues", () => {
  it("gives a tile the issues about any of its items, the first due on top", () => {
    expect(listOpen("lifts")).toEqual([44, 42]);
  });

  it("gives an item its own and not another item's", () => {
    expect(listOpen("lift-2")).toEqual([44, 42]);
    expect(listOpen("lift-1")).toEqual([44]);
  });

  it("gives an item what is about its whole tile", () => {
    expect(listOpen("extinguisher-a-3")).toEqual([39]);
  });
});

describe("getLastServiced", () => {
  it("takes the latest recorded visit and leaves out ones still to come", () => {
    expect(getLastServiced(ISSUES, find("lift-2"))).toBe("2026-12-07");
    expect(getLastServiced(ISSUES, find("lounge-chairs"))).toBe("");
  });
});
