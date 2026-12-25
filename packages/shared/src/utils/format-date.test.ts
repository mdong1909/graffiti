import { describe, expect, it } from "vite-plus/test";

import { formatDate } from "./format-date.ts";

const LATE_ON_THE_FIRST = "2026-01-01T17:00:00Z";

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
});
