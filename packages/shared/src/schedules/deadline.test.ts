import { describe, expect, it } from "vite-plus/test";

import { DEFAULT_APPEARANCE } from "../theme/appearance.ts";
import { deadlinePresets, fortnightOf, isInWorkingHours, momentOn } from "./deadline.ts";

const ZONE = "America/Chicago";
const REGION = { ...DEFAULT_APPEARANCE.region, week: "monday" } as const;

/** In Chicago, by the wall clock. */
const at = (date: string, time: string) => momentOn(date, time, ZONE);
const presets = (date: string, time: string) => deadlinePresets(at(date, time), ZONE);

describe("deadlinePresets", () => {
  it("offers the end of today, tomorrow morning, and the end of the week", () => {
    expect(presets("2026-12-16", "14:00")).toEqual([
      at("2026-12-16", "18:00"),
      at("2026-12-17", "10:00"),
      at("2026-12-18", "17:00"),
    ]);
  });

  it("leaves out what has passed, and puts them in order", () => {
    expect(presets("2026-12-18", "12:00")).toEqual([
      at("2026-12-18", "17:00"),
      at("2026-12-18", "18:00"),
      at("2026-12-19", "10:00"),
    ]);
    expect(presets("2026-12-18", "19:00")).toEqual([
      at("2026-12-19", "10:00"),
      at("2026-12-25", "17:00"),
    ]);
  });
});

describe("fortnightOf", () => {
  const clock = { timeZone: ZONE, region: REGION };
  const now = at("2026-12-16", "14:00");

  it("starts with this week", () => {
    const days = fortnightOf(at("2026-12-18", "17:00"), now, clock);
    expect([days[0], days.at(-1), days.length]).toEqual(["2026-12-14", "2026-12-27", 14]);
  });

  it("goes on to the week of a later day", () => {
    expect(fortnightOf(at("2027-01-06", "17:00"), now, clock)[0]).toBe("2027-01-04");
  });
});

describe("isInWorkingHours", () => {
  it("is nine to five on a weekday, where someone is", () => {
    const friday = at("2026-12-18", "10:00");
    expect(isInWorkingHours(friday, ZONE)).toBe(true);
    expect(isInWorkingHours(friday, "Europe/Berlin")).toBe(false);
    expect(isInWorkingHours(at("2026-12-19", "10:00"), ZONE)).toBe(false);
  });
});
