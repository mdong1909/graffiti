import { describe, expect, it } from "vite-plus/test";

import { ISSUES } from "../../issues/parts/estate-issues";
import type { FoundEquipment } from "./estate-equipment";
import {
  describeEquipment,
  findEquipment,
  getLastServiced,
  listFiles,
  splitIssues,
} from "./estate-equipment";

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

const listNames = (id: string) => listFiles(find(id)).map(({ name }) => name);

describe("listFiles", () => {
  it("gives an item its tile's files with its own, and none of another item's", () => {
    expect(listNames("lift-2")).toEqual([
      "Lift maintenance contract",
      "Lift 2 door motor warranty",
      "Lift 2 certificate 2026",
      "Riser 5 manual",
    ]);
    expect(listNames("lift-1")).toEqual(["Lift maintenance contract", "Riser 5 manual"]);
  });
});

describe("getLastServiced", () => {
  it("takes the latest recorded visit and leaves out ones still to come", () => {
    expect(getLastServiced(ISSUES, find("lift-2"))).toBe("2026-12-07");
    expect(getLastServiced(ISSUES, find("lounge-chairs"))).toBe("");
  });
});

describe("describeEquipment", () => {
  it("says how many only when there are several", () => {
    expect(describeEquipment({ count: 3, location: "Gym" })).toBe("3 · Gym");
    expect(describeEquipment({ count: 1, location: "Gym" })).toBe("Gym");
  });
});
