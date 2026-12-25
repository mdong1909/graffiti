import { describe, expect, it } from "vite-plus/test";

import { momentRangeLabel, momentText, parseMoment, zoneCityLabel } from "./momentRange.ts";
import type { Clock } from "./time.ts";

const US: Clock = {
  timeZone: "America/Chicago",
  region: { time: "12", date: "mdy", week: "sunday", numbers: "comma" },
};
const NOW = Date.parse("2026-12-18T15:05:00-06:00");
const at = (text: string) => Date.parse(text);

describe("parseMoment", () => {
  it("reads back every way a region writes a moment", () => {
    for (const time of ["12", "24"] as const) {
      for (const date of ["mdy", "dmy", "ymd"] as const) {
        const clock = { ...US, region: { ...US.region, time, date } };
        for (const moment of [at("2026-12-14T00:07:00-06:00"), at("2025-07-04T12:30:00-05:00")]) {
          expect(parseMoment(momentText(moment, NOW, clock), NOW, clock)).toBe(moment);
        }
      }
    }
  });

  it("takes a day or a time alone", () => {
    expect(parseMoment("Dec 14", NOW, US)).toBe(at("2026-12-14T00:00:00-06:00"));
    expect(parseMoment("9:12 am", NOW, US)).toBe(at("2026-12-18T09:12:00-06:00"));
    expect(parseMoment("9am", NOW, US)).toBe(at("2026-12-18T09:00:00-06:00"));
    expect(parseMoment("now", NOW, US)).toBe(NOW);
  });

  it("keeps a pasted timestamp's own zone, and reads one without in the clock's", () => {
    expect(parseMoment("2026-12-18T15:20:31.004Z", NOW, US)).toBe(at("2026-12-18T15:20:31.004Z"));
    expect(parseMoment("2026-12-18T15:20:00+01:00", NOW, US)).toBe(at("2026-12-18T14:20:00Z"));
    expect(parseMoment("2026-12-18 09:20", NOW, US)).toBe(at("2026-12-18T09:20:00-06:00"));
  });

  it("keeps the seconds of a time without a zone", () => {
    expect(parseMoment("2026-12-18T09:12:31.004", NOW, US)).toBe(
      at("2026-12-18T09:12:31.004-06:00"),
    );
    expect(parseMoment("2026-12-18 09:12:31", NOW, US)).toBe(at("2026-12-18T09:12:31-06:00"));
    expect(parseMoment("9:12:31.5 am", NOW, US)).toBe(at("2026-12-18T09:12:31.500-06:00"));
  });

  it("takes a day with no year as the last one there was", () => {
    const january = at("2027-01-02T09:00:00-06:00");
    expect(parseMoment("Dec 30", january, US)).toBe(at("2026-12-30T00:00:00-06:00"));
  });

  it("refuses what isn't a moment", () => {
    for (const text of [
      "",
      "18",
      "Feb 30",
      "25:00",
      "9:75 AM",
      "09:12:75",
      "13:00 PM",
      "Smarch 3",
      "Dec 18 at",
    ]) {
      expect(parseMoment(text, NOW, US)).toBeNull();
    }
  });
});

const label = (from: string, before: string) =>
  momentRangeLabel({ from: at(from), before: at(before) }, NOW, US).replaceAll("\u200a", "");

describe("momentRangeLabel", () => {
  it("says only what the range needs", () => {
    expect(label("2026-12-18T09:12:00-06:00", "2026-12-18T10:04:00-06:00")).toBe("9:12–10:04 AM");
    expect(label("2026-12-14T09:12:00-06:00", "2026-12-14T10:04:00-06:00")).toBe(
      "Dec 14, 9:12–10:04 AM",
    );
    expect(label("2026-12-17T23:00:00-06:00", "2026-12-18T01:00:00-06:00")).toBe(
      "Dec 17, 11:00 PM–Dec 18, 1:00 AM",
    );
  });

  it("names whole days by their dates, ending with the last one", () => {
    expect(label("2026-12-03T00:00:00-06:00", "2026-12-10T00:00:00-06:00")).toBe("Dec 3–9");
    expect(label("2026-12-03T00:00:00-06:00", "2026-12-04T00:00:00-06:00")).toBe("Dec 3");
  });

  it("doesn't call seconds after midnight a whole day", () => {
    expect(label("2026-12-14T00:00:30-06:00", "2026-12-14T00:00:40-06:00")).not.toBe("Dec 14");
    expect(label("2026-12-14T00:00:00-06:00", "2026-12-15T00:00:30-06:00")).toBe(
      "Dec 14, 12:00 AM–Dec 15, 12:00 AM",
    );
  });
});

describe("zoneCityLabel", () => {
  it("names the city and how far it is from GMT", () => {
    expect(zoneCityLabel("America/Chicago", NOW)).toBe("Chicago, GMT−6");
    expect(zoneCityLabel("Asia/Kolkata", NOW)).toBe("Kolkata, GMT+5:30");
    expect(zoneCityLabel("UTC", NOW)).toBe("UTC");
  });
});
