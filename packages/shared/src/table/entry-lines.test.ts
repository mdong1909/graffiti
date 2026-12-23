import { describe, expect, it } from "vite-plus/test";

import { isBadAmount, parseAmount, pasteCells } from "./entry-lines.ts";

const KEYS = ["item", "quantity", "rate"];

describe("parseAmount", () => {
  it("reads an amount as people type it", () => {
    expect(parseAmount("$1,850.50")).toBe(1850.5);
    expect(parseAmount(" 12 ")).toBe(12);
  });

  it("refuses words, negatives and what only JavaScript calls a number", () => {
    for (const value of ["two", "420 each", "-5", "1e3", "0x10", "Infinity", ".", ""]) {
      expect(parseAmount(value)).toBeNull();
    }
  });
});

describe("isBadAmount", () => {
  it("lets a cell be empty", () => {
    expect(isBadAmount(undefined)).toBe(false);
    expect(isBadAmount("  ")).toBe(false);
    expect(isBadAmount("two")).toBe(true);
  });
});

describe("pasteCells", () => {
  it("fills right and down from the cell pasted into, and adds the lines it needs", () => {
    const lines = [{ id: 4, cells: { item: "Cleaner", quantity: "1" } }];

    expect(pasteCells(lines, KEYS, "2\t10\r\n3\t20\r\n", 0, 1)).toEqual([
      { id: 4, cells: { item: "Cleaner", quantity: "2", rate: "10" } },
      { id: 5, cells: { quantity: "3", rate: "20" } },
    ]);
  });

  it("clears the cells an empty one lands on, at the end of a row and in the last row", () => {
    const lines = [
      { id: 1, cells: { item: "Cleaner", quantity: "1", rate: "100" } },
      { id: 2, cells: { item: "Guard", quantity: "3", rate: "200" } },
    ];

    expect(pasteCells(lines, KEYS, "New\t2\t\r\n\t\t\r\n", 0, 0)).toEqual([
      { id: 1, cells: { item: "New", quantity: "2", rate: "" } },
      { id: 2, cells: { item: "", quantity: "", rate: "" } },
    ]);
  });

  it("drops columns past the last one", () => {
    expect(pasteCells([], KEYS, "10\textra", 0, 2)).toEqual([{ id: 1, cells: { rate: "10" } }]);
  });
});
