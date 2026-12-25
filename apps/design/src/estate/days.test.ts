import { describe, expect, it } from "vite-plus/test";

import { addMonths } from "./days";

describe("addMonths", () => {
  it("keeps the last day of the month without drifting", () => {
    expect([1, 2, 3].map((months) => addMonths("2027-01-31", months))).toEqual([
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("goes into the next year", () => {
    expect(addMonths("2026-12-05", 1)).toBe("2027-01-05");
  });
});
