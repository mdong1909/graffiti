import { describe, expect, it } from "vite-plus/test";

import type { EventKind } from "./event-kinds";
import type { EstateEvent } from "./events";
import { formatTime, formatWhen, groupByDay, groupByThing, rollUpRoutine } from "./feed";

const NOW = new Date("2026-12-23T15:00:00+08:00");

const event = (kind: EventKind, at: string, thingId = "1"): EstateEvent => ({
  id: `${kind}-${at}`,
  kind,
  actorName: "Namey McFakerson",
  thing: {
    type: "contract",
    id: thingId,
    title: `Contract ${thingId}`,
  },
  at: new Date(at),
});

describe("formatTime", () => {
  it("shows the estate's time, not the reader's", () => {
    expect(formatTime(new Date("2026-12-22T16:05:00Z"))).toBe("00:05");
  });
});

describe("formatWhen", () => {
  it("shortens to a time today, then a day", () => {
    const when = [
      "2026-12-23T08:47:00+08:00",
      "2026-12-22T23:59:00+08:00",
      "2026-12-21T09:30:00+08:00",
    ];

    expect(when.map((at) => formatWhen(new Date(at), NOW))).toEqual([
      "08:47",
      "Yesterday",
      "Dec 21",
    ]);
  });
});

describe("groupByDay", () => {
  it("splits days at the estate's midnight", () => {
    const days = groupByDay(
      [
        event("esignature.signed", "2026-12-22T16:30:00Z"),
        event("esignature.sent", "2026-12-22T15:30:00Z"),
      ],
      NOW,
    );

    expect(days.map((day) => day.label)).toEqual(["Today", "Yesterday"]);
  });

  it("names older days by weekday and date", () => {
    const days = groupByDay([event("esignature.sent", "2026-12-21T10:00:00+08:00")], NOW);

    expect(days[0]?.label).toBe("Monday, December 21");
  });
});

describe("groupByThing", () => {
  it("keeps one thing's events together, led by its newest", () => {
    const things = groupByThing([
      event("esignature.signed", "2026-12-23T10:00:00+08:00", "a"),
      event("esignature.refused", "2026-12-23T09:00:00+08:00", "b"),
      event("esignature.sent", "2026-12-22T10:00:00+08:00", "a"),
    ]);

    expect(things.map((thing) => [thing.title, thing.events.length])).toEqual([
      ["Contract a", 2],
      ["Contract b", 1],
    ]);
    expect(things[0]?.events[0].kind).toBe("esignature.signed");
  });
});

describe("rollUpRoutine", () => {
  it("counts routine events by kind and keeps the rest", () => {
    const { notable, routine } = rollUpRoutine([
      event("esignature.signed", "2026-12-23T10:00:00+08:00"),
      event("attendance.in", "2026-12-23T09:00:00+08:00"),
      event("attendance.in", "2026-12-23T08:50:00+08:00"),
      event("tenders.bid", "2026-12-23T08:00:00+08:00"),
    ]);

    expect(notable.map(({ kind }) => kind)).toEqual(["esignature.signed"]);
    expect(routine).toEqual(["2 clock-ins", "1 sealed bid"]);
  });

  it("keeps a correction to a clock-in, which someone may need to question", () => {
    const { notable } = rollUpRoutine([event("attendance.corrected", "2026-12-23T09:00:00+08:00")]);

    expect(notable).toHaveLength(1);
  });
});
