import { describe, expect, it } from "vite-plus/test";

import { formatZonedTime, readZonedTime } from "./zoned-time";

describe("readZonedTime", () => {
  it("reads the time in the estate's zone, on both sides of a clock change", () => {
    expect(readZonedTime("2027-01-22T17:00", "Asia/Singapore")).toEqual(
      new Date("2027-01-22T09:00:00Z"),
    );
    // New York's clocks go forward at 2:00 on 14 March 2027.
    expect(readZonedTime("2027-03-14T01:30", "America/New_York")).toEqual(
      new Date("2027-03-14T06:30:00Z"),
    );
    expect(readZonedTime("2027-03-14T03:30", "America/New_York")).toEqual(
      new Date("2027-03-14T07:30:00Z"),
    );
  });

  it("gives null for a time the clocks skip, and reads one they repeat", () => {
    expect(readZonedTime("2027-03-14T02:30", "America/New_York")).toBeNull();
    expect(readZonedTime("2027-11-07T01:30", "America/New_York")).not.toBeNull();
  });

  it("gives null for an empty input", () => {
    expect(readZonedTime("", "Asia/Singapore")).toBeNull();
  });
});

describe("formatZonedTime", () => {
  it("names the zone", () => {
    expect(formatZonedTime(new Date("2027-01-22T09:00:00Z"), "Asia/Singapore")).toBe(
      "Fri, Jan 22, 2027 at 5:00 PM (Asia/Singapore)",
    );
  });
});
