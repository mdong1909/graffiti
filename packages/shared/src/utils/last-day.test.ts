import { describe, expect, it } from "vite-plus/test";

import { getLastDay } from "./last-day";

describe("getLastDay", () => {
  it("ends the day before the same date", () => {
    expect(getLastDay("2027-01-01", 12)).toBe("2027-12-31");
    expect(getLastDay("2027-03-15", 6)).toBe("2027-09-14");
  });

  it("ends on the month's last day when it has no such date", () => {
    expect(getLastDay("2027-08-31", 6)).toBe("2028-02-29");
  });
});
