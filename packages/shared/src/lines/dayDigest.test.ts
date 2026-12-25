import { describe, expect, it } from "vite-plus/test";

import { digestByDay } from "./dayDigest.ts";

const UPLOADED = { one: "file uploaded", many: "files uploaded" };
const TRASHED = { one: "file moved to the trash", many: "files moved to the trash" };

const event = (id: string, at: string, routine: typeof UPLOADED | null = null) => ({
  id,
  at: Date.parse(at),
  routine,
});

const digest = (events: ReadonlyArray<ReturnType<typeof event>>, hasEarlier = false) =>
  digestByDay(events, { timeZone: "Asia/Singapore", hasEarlier }).map(({ id, rows }) => [
    id,
    ...rows.map((row) => (row.kind === "event" ? row.event.id : row.summary)),
  ]);

describe("digestByDay", () => {
  it("gives what matters a row each, then counts the routine by kind", () => {
    expect(
      digest([
        event("a", "2026-12-23T15:00:00+08:00", UPLOADED),
        event("signed", "2026-12-23T14:00:00+08:00"),
        event("b", "2026-12-23T13:00:00+08:00", TRASHED),
        event("c", "2026-12-23T12:00:00+08:00", UPLOADED),
        event("sent", "2026-12-23T11:00:00+08:00"),
      ]),
    ).toEqual([["2026-12-23", "signed", "sent", "2 files uploaded, 1 file moved to the trash"]]);
  });

  it("starts a day at the reader's midnight", () => {
    expect(
      digest([
        event("after", "2026-12-22T16:30:00Z", UPLOADED),
        event("before", "2026-12-22T15:30:00Z", UPLOADED),
      ]),
    ).toEqual([
      ["2026-12-23", "1 file uploaded"],
      ["2026-12-22", "1 file uploaded"],
    ]);
  });

  it("holds back the count of a day that may have more to load, but not its other rows", () => {
    const events = [
      event("a", "2026-12-23T15:00:00+08:00", UPLOADED),
      event("signed", "2026-12-22T15:00:00+08:00"),
      event("b", "2026-12-22T14:00:00+08:00", UPLOADED),
    ];

    expect(digest(events, true)).toEqual([
      ["2026-12-23", "1 file uploaded"],
      ["2026-12-22", "signed"],
    ]);
    expect(digest(events.slice(2), true)).toEqual([]);
  });
});
