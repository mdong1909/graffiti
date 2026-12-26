import { describe, expect, it } from "vite-plus/test";

import { formatDate } from "./format-date.ts";

const LATE_ON_THE_FIRST = "2026-01-01T17:00:00Z";

const writeInManyWays = () => [
  formatDate(LATE_ON_THE_FIRST, { timeZone: "America/New_York" }),
  formatDate(LATE_ON_THE_FIRST, { dateStyle: "medium", timeZone: "Asia/Singapore" }),
  formatDate(LATE_ON_THE_FIRST, { dateStyle: "full", timeZone: "Asia/Singapore" }),
  formatDate(LATE_ON_THE_FIRST, { dateStyle: "full", timeZone: "UTC" }),
  formatDate(LATE_ON_THE_FIRST, { day: "numeric", timeZone: "Asia/Singapore" }),
  formatDate(LATE_ON_THE_FIRST, { day: undefined, timeZone: "Asia/Singapore" }),
];

const writeNowhere = () => formatDate(LATE_ON_THE_FIRST, { timeZone: "Nowhere/Here" });

describe("formatDate", () => {
  it("writes the day it is in the given zone, whatever zone it runs in", () => {
    expect(formatDate(LATE_ON_THE_FIRST, { timeZone: "UTC" })).toBe("Jan 1, 2026");
    expect(formatDate(LATE_ON_THE_FIRST, { timeZone: "Asia/Singapore" })).toBe("Jan 2, 2026");
  });

  it("writes only the parts asked for", () => {
    expect(formatDate(LATE_ON_THE_FIRST, { weekday: "short", timeZone: "Asia/Singapore" })).toBe(
      "Fri",
    );
  });

  it("keeps zones and parts apart, however often they're asked for", () => {
    const expected = [
      "Jan 1, 2026",
      "Jan 2, 2026",
      "Friday, January 2, 2026",
      "Thursday, January 1, 2026",
      "2",
      "1/2/2026",
    ];

    expect(writeInManyWays()).toEqual(expected);
    expect(writeInManyWays()).toEqual(expected);
  });

  it("refuses a zone that doesn't exist, every time", () => {
    expect(writeNowhere).toThrow(RangeError);
    expect(writeNowhere).toThrow(RangeError);
  });
});
