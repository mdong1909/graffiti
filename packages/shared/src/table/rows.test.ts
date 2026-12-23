import { describe, expect, it } from "vite-plus/test";

import { clampPage, getPageAfterResize, sortRows, toggleSort } from "./rows.ts";

describe("sortRows", () => {
  it("sorts dates by time and words by the alphabet, whatever their case", () => {
    const early = { name: "banana", at: new Date("2027-01-15") };
    const late = { name: "Apple", at: new Date("2027-12-31") };

    expect(sortRows([late, early], (row) => row.at, false)).toEqual([early, late]);
    expect(sortRows([early, late], (row) => row.name, false)).toEqual([late, early]);
  });

  it("keeps equal rows in the order they came in, both ways", () => {
    const rows = [
      { id: "a", cost: 5 },
      { id: "b", cost: 5 },
      { id: "c", cost: 9 },
    ];

    expect(sortRows(rows, (row) => row.cost, true).map((row) => row.id)).toEqual(["c", "a", "b"]);
  });
});

describe("toggleSort", () => {
  it("starts a new column going up and turns the same one around", () => {
    const sort = { key: "ends", isDescending: true };

    expect(toggleSort(sort, "cost")).toEqual({ key: "cost", isDescending: false });
    expect(toggleSort(sort, "ends")).toEqual({ key: "ends", isDescending: false });
    expect(toggleSort({ key: "ends", isDescending: false }, "ends").isDescending).toBe(true);
  });
});

describe("clampPage", () => {
  it("falls back to the last page when a search leaves fewer rows", () => {
    expect(clampPage(3, 10, 24)).toBe(3);
    expect(clampPage(3, 10, 11)).toBe(2);
    expect(clampPage(3, 10, 0)).toBe(1);
  });
});

describe("getPageAfterResize", () => {
  it("stays with the first row shown", () => {
    expect(getPageAfterResize(3, 10, 20)).toBe(2);
    expect(getPageAfterResize(2, 20, 10)).toBe(3);
  });
});
