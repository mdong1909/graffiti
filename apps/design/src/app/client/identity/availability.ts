import { listText } from "@graffiti/shared/format/format.js";
import {
  dateText,
  hourLabel,
  timeRangeLabel,
  wallClock,
  weekdayLabel,
  zoneOffsetMinutes,
} from "@graffiti/shared/time/time.ts";
import type { Clock, RegionFormats } from "@graffiti/shared/time/time.ts";
import { fbs } from "fbtee";

import { instantFor } from "../../shared/timezone.ts";
import { isWorkingAt } from "../../shared/working-hours.ts";
import type { WorkingHours } from "../../shared/working-hours.ts";

/**
 * Your day beside other people's, for the Availability section on a profile and planning a time
 * there or with a team: when everyone works, when everyone's free, and times to propose.
 * Everything is instants; the components draw it on the viewer's clock.
 */

const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
/** Times are found and proposed in half hours. */
export const SLOT = 30 * MINUTE;
/** How many days ahead to look for times to propose. */
const DAYS_AHEAD = 7;
/** How many times to propose. */
const MAX_TIMES = 3;

export type AvailabilitySpan = { start: number; end: number };

/** One person: their zone, their working hours, and what's busy. On leave, they work at no time. */
export type AvailabilitySide = {
  zone: string;
  hours: WorkingHours;
  /** Busy stretches from their calendar. */
  busy: Array<AvailabilitySpan>;
  onLeave?: boolean | undefined;
};

/**
 * What a day's bar says when someone doesn't work on it: "Saturday, day off", the day `at` falls on
 * on their clock.
 */
export function dayOffLabel(at: number, clock: Clock): string {
  return fbs(
    [fbs.param("weekday", weekdayLabel(at, clock, "long")), ", day off"],
    "On the bar of someone's day when they don't work on it, such as Saturday, day off",
  );
}

/** Whether `side` is working at `instant`. */
const isWorking = (side: AvailabilitySide, instant: number) =>
  !side.onLeave && isWorkingAt(side.hours, wallClock(instant, side.zone));

/** No working hours: the day drawn as an empty grid while someone's hours aren't known yet. */
export const NO_HOURS: WorkingHours = { days: [], start: 0, end: 0 };

type Part = "work" | "awake" | "night";

/** Working hours count as work; otherwise 10 PM to 6 AM is night. */
function partAt(side: AvailabilitySide, instant: number): Part {
  if (isWorking(side, instant)) {
    return "work";
  }
  const clock = wallClock(instant, side.zone);
  return clock.minutes < 6 * 60 || clock.minutes >= 22 * 60 ? "night" : "awake";
}

const isBusy = (side: AvailabilitySide, instant: number) =>
  side.busy.some((block) => instant >= block.start && instant < block.end);

/** Midnight in `zone`, `days` after the day `instant` falls on there. */
export function midnight(zone: string, instant: number, days: number): number {
  const { date } = wallClock(instant, zone);
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, (day ?? 1) + days))
    .toISOString()
    .slice(0, 10);
  return instantFor(target, "00:00", zone) ?? instant + days * 24 * HOUR;
}

/**
 * How finely times are found and picked: half hours, which is how most meetings run, or
 * quarter hours when one of `zones` is off the half hour at `at` (Nepal's +5:45), so their half
 * hours can still be picked. India's +5:30 keeps half hours, since they line up.
 */
export function slotStep(zones: ReadonlyArray<string>, at: number): number {
  return zones.every((zone) => zoneOffsetMinutes(zone, at) % 30 === 0) ? SLOT : STEP;
}

/** Each person's part of the day and whether they're busy, read at a slot's middle. */
type Slot = { start: number; end: number; parts: Array<Part>; busy: Array<boolean> };

/** The slots from `from` to `to`, read for everyone in `sides`. */
function slotsFor(sides: ReadonlyArray<AvailabilitySide>, from: number, to: number): Array<Slot> {
  const step = slotStep(
    sides.map((side) => side.zone),
    from,
  );
  const slots: Array<Slot> = [];
  for (let start = from; start < to; start += step) {
    const middle = start + step / 2;
    slots.push({
      start,
      end: start + step,
      parts: sides.map((side) => partAt(side, middle)),
      busy: sides.map((side) => isBusy(side, middle)),
    });
  }
  return slots;
}

const allWork = (slot: Slot) => slot.parts.every((part) => part === "work");
const freeAt = (slot: Slot, who: number) => slot.parts[who] === "work" && !slot.busy[who];
const allFree = (slot: Slot) => slot.parts.every((_, who) => freeAt(slot, who));
const allAwake = (slot: Slot) => slot.parts.every((part) => part !== "night");

/** Stretches of slots where `test` holds, each starting no earlier than `from`. */
function stretches(
  slots: Array<Slot>,
  test: (slot: Slot) => boolean,
  from: number,
): Array<AvailabilitySpan> {
  const found: Array<AvailabilitySpan> = [];
  for (const slot of slots) {
    if (!test(slot)) {
      continue;
    }
    const last = found.at(-1);
    if (last && last.end === slot.start) {
      last.end = slot.end;
    } else {
      found.push({ start: slot.start, end: slot.end });
    }
  }
  return found.flatMap((span) => {
    const clipped = { start: Math.max(span.start, from), end: span.end };
    return clipped.end - clipped.start >= SLOT ? [clipped] : [];
  });
}

/** The next slot boundary at or after `now`, which a proposed time starts from. */
const nextSlot = (now: number, step: number) => Math.ceil(now / step) * step;

/** A time to propose, and how many of the people it was found for are free then. */
export type SuggestedTime = AvailabilitySpan & { free: number };

/** The day `days` after today in your zone, as slots for everyone. */
function dayFor(sides: ReadonlyArray<AvailabilitySide>, now: number, days: number) {
  const zone = sides[0]?.zone ?? "UTC";
  return slotsFor(sides, midnight(zone, now, days), midnight(zone, now, days + 1));
}

/** The half hour from `slots[index]` when the most people are free throughout, you among them. */
function mostFree(slots: Array<Slot>, index: number, now: number): SuggestedTime | null {
  const slot = slots[index];
  if (!slot || slot.start < now) {
    return null;
  }
  const end = slot.start + SLOT;
  const covering = slots.slice(index).filter((each) => each.start < end);
  if (covering.at(-1)?.end !== end) {
    return null;
  }
  const throughout = (who: number) => covering.every((each) => freeAt(each, who));
  if (!throughout(0)) {
    return null;
  }
  return { start: slot.start, end, free: slot.parts.filter((_, who) => throughout(who)).length };
}

/**
 * Up to three times to propose, one a day, today first: on each day, the first stretch from now
 * on of at least half an hour when everyone works and nobody's busy. With more than two people
 * there's often no such time, so then each day offers its earliest half hour when the most of
 * them are free, you always among them, and the three days with the most are proposed.
 */
export function suggestTimes(
  sides: ReadonlyArray<AvailabilitySide>,
  now: number,
): Array<SuggestedTime> {
  const step = slotStep(
    sides.map((side) => side.zone),
    now,
  );
  const days = Array.from({ length: DAYS_AHEAD }, (_, days) => dayFor(sides, now, days));
  const everyone = days.flatMap((slots) => {
    const first = stretches(slots, allFree, nextSlot(now, step))[0];
    return first ? [{ ...first, free: sides.length }] : [];
  });
  if (everyone.length > 0 || sides.length <= 2) {
    return everyone.slice(0, MAX_TIMES);
  }
  const best = days.flatMap((slots) => {
    let top: SuggestedTime | null = null;
    for (const index of slots.keys()) {
      const time = mostFree(slots, index, now);
      if (time && (!top || time.free > top.free)) {
        top = time;
      }
    }
    return top ? [top] : [];
  });
  return best
    .sort((a, b) => b.free - a.free || a.start - b.start)
    .slice(0, MAX_TIMES)
    .sort((a, b) => a.start - b.start);
}

/** A suggested time as a plain span. */
const spanOf = ({ start, end }: AvailabilitySpan): AvailabilitySpan => ({ start, end });

export type AvailabilityAnswer =
  /** You're both free later today, from `slot.start` (or now) to `slot.end`. */
  | { kind: "free"; slot: AvailabilitySpan }
  /** Nothing left today, and the next time you're both free is `slot`, on a later day. */
  | { kind: "later"; slot: AvailabilitySpan }
  /** Your working hours still overlap today, but busy times cover all of it. */
  | { kind: "taken"; next: AvailabilitySpan | null }
  /** Your working hours never overlap; the closest is when you're both awake today. */
  | { kind: "none"; closest: AvailabilitySpan | null }
  | { kind: "on-leave" };

/** The one sentence the section starts with, as data. */
export function availabilityAnswer({
  you,
  them,
  now,
}: {
  you: AvailabilitySide;
  them: AvailabilitySide;
  now: number;
}): AvailabilityAnswer {
  if (them.onLeave) {
    return { kind: "on-leave" };
  }
  const sides = [you, them];
  const slots = dayFor(sides, now, 0);
  const from = nextSlot(
    now,
    slotStep(
      sides.map((side) => side.zone),
      now,
    ),
  );
  // A stretch already under way keeps its start, so it reads "9 – 10 AM" at 9:12, as long as
  // half an hour of it is left.
  const free = stretches(slots, allFree, 0).find(
    (span) => span.end - Math.max(span.start, now) >= SLOT,
  );
  if (free) {
    return { kind: "free", slot: free };
  }
  const times = suggestTimes(sides, now);
  const later = times.find((time) => time.start >= midnight(you.zone, now, 1));
  const next = later ? spanOf(later) : null;
  if (stretches(slots, allWork, from).length > 0) {
    return { kind: "taken", next };
  }
  if (times[0]) {
    return { kind: "later", slot: spanOf(times[0]) };
  }
  const week = slotsFor(sides, midnight(you.zone, now, 0), midnight(you.zone, now, DAYS_AHEAD));
  if (week.some(allWork)) {
    return { kind: "taken", next: null };
  }
  return { kind: "none", closest: stretches(slots, allAwake, from)[0] ?? null };
}

/** The timeline's step: working hours, picks, and the pointer all land on quarter hours. */
export const STEP = 15 * MINUTE;

/** When `side` works between `start` and `end`, as stretches on the quarter hour. */
export function workSpans(
  side: AvailabilitySide,
  start: number,
  end: number,
): Array<AvailabilitySpan> {
  const spans: Array<AvailabilitySpan> = [];
  for (let at = start; at < end; at += STEP) {
    if (!isWorking(side, at)) {
      continue;
    }
    const last = spans.at(-1);
    if (last && last.end === at) {
      last.end = at + STEP;
    } else {
      spans.push({ start: at, end: at + STEP });
    }
  }
  return spans;
}

/** Where two lists of stretches overlap, such as both people's working hours. */
export function intersectSpans(
  a: ReadonlyArray<AvailabilitySpan>,
  b: ReadonlyArray<AvailabilitySpan>,
): Array<AvailabilitySpan> {
  return a.flatMap((x) =>
    b.flatMap((y) => {
      const start = Math.max(x.start, y.start);
      const end = Math.min(x.end, y.end);
      return end > start ? [{ start, end }] : [];
    }),
  );
}

/** What's left of `a` once every stretch in `b` is cut out of it, such as meetings outside working hours. */
export function subtractSpans(
  a: ReadonlyArray<AvailabilitySpan>,
  b: ReadonlyArray<AvailabilitySpan>,
): Array<AvailabilitySpan> {
  const cuts = [...b].sort((x, y) => x.start - y.start);
  return a.flatMap((x) => {
    const left: Array<AvailabilitySpan> = [];
    let from = x.start;
    for (const cut of cuts) {
      if (cut.end <= from || cut.start >= x.end) {
        continue;
      }
      if (cut.start > from) {
        left.push({ start: from, end: cut.start });
      }
      from = Math.max(from, cut.end);
    }
    if (from < x.end) {
      left.push({ start: from, end: x.end });
    }
    return left;
  });
}

/** Why someone can't make a time you picked: leave, a meeting, or it's outside their working hours. */
export type PickConflict = { who: number; reason: "leave" | "busy" | "hours" };

/** What's wrong with a time you picked: it has passed, or who among `sides` can't make it. */
export type PickProblem = { kind: "past" } | { kind: "conflicts"; conflicts: Array<PickConflict> };

export function pickProblem({
  pick,
  sides,
  now,
}: {
  pick: AvailabilitySpan;
  sides: ReadonlyArray<AvailabilitySide>;
  now: number;
}): PickProblem | null {
  if (pick.start < now) {
    return { kind: "past" };
  }
  const conflicts = sides.flatMap((side, who): Array<PickConflict> => {
    if (side.onLeave) {
      return [{ who, reason: "leave" }];
    }
    if (side.busy.some((block) => block.start < pick.end && block.end > pick.start)) {
      return [{ who, reason: "busy" }];
    }
    const works = workSpans(side, pick.start, pick.end).some(
      (span) => span.start <= pick.start && span.end >= pick.end,
    );
    return works ? [] : [{ who, reason: "hours" }];
  });
  return conflicts.length > 0 ? { kind: "conflicts", conflicts } : null;
}

/** How many days after today, on `zone`'s calendar, `instant` falls. */
export function daysFromToday(instant: number, now: number, zone: string): number {
  return Math.round((midnight(zone, instant, 0) - midnight(zone, now, 0)) / (24 * HOUR));
}

/** Today's date on `zone`'s calendar, as days since 1970. */
function calendarToday(zone: string, now: number): number {
  return Date.parse(`${wallClock(now, zone).date}T00:00:00Z`) / (24 * HOUR);
}

/**
 * The same date, `offset` days after today on `from`'s calendar, counted on `to`'s instead, so
 * lining the day up with the other clock keeps the date you were on.
 */
export function alignedOffset(offset: number, from: string, to: string, now: number): number {
  return offset + calendarToday(from, now) - calendarToday(to, now);
}

/**
 * Labels along one zone's clock across your day, every 3 hours, with midnight as the weekday.
 * It steps in quarter hours, since in a half-hour zone like India's no hour of yours starts on
 * one of theirs. `every6` marks the ones a narrow chart keeps.
 */
export function hourTicks(
  zone: string,
  dayStart: number,
  dayEnd: number,
  region: RegionFormats,
): Array<{ at: number; label: string; every6: boolean; day: boolean }> {
  const clock = { timeZone: zone, region };
  const ticks = [];
  for (let at = dayStart; at < dayEnd; at += 15 * MINUTE) {
    const { minutes } = wallClock(at, zone);
    if (minutes % 180 !== 0) {
      continue;
    }
    const day = minutes === 0 && at !== dayStart;
    ticks.push({
      at,
      label: day ? weekdayLabel(at, clock) : hourLabel(at, clock),
      every6: minutes % 360 === 0,
      day,
    });
  }
  return ticks;
}

/** "9–10 AM", or "9:30–10:00 AM" when either end is off the hour, in `zone`. */
export function formatSpan(span: AvailabilitySpan, zone: string, region: RegionFormats): string {
  return timeRangeLabel(span.start, span.end, { timeZone: zone, region });
}

/** "11 AM", or "11:30 AM" off the hour, in `zone`. */
export function formatClock(instant: number, zone: string, region: RegionFormats): string {
  return hourLabel(instant, { timeZone: zone, region });
}

/** "Tue, Dec 15" in `zone`. */
export function formatDate(instant: number, zone: string, region: RegionFormats): string {
  return dateText(instant, { timeZone: zone, region }, { weekday: "short" });
}

/** "Today", "Tomorrow", or "Thu, Dec 17" for when `at` falls on your calendar. */
export function dayLabel(at: number, now: number, zone: string, region: RegionFormats): string {
  if (at < midnight(zone, now, 1)) {
    return "Today";
  }
  if (at < midnight(zone, now, 2)) {
    return "Tomorrow";
  }
  return formatDate(at, zone, region);
}

/**
 * What Copy writes, ready to paste into Chat: each time on your clock, then in parentheses on
 * everyone else's, those sharing a zone together.
 */
export function copiedTimes({
  times,
  people,
  yourZone,
  region,
}: {
  times: ReadonlyArray<AvailabilitySpan>;
  /** Everyone but you: their first names and zones. */
  people: ReadonlyArray<{ name: string; zone: string }>;
  yourZone: string;
  region: RegionFormats;
}): string {
  const zones = new Map<string, Array<string>>();
  for (const person of people) {
    zones.set(person.zone, [...(zones.get(person.zone) ?? []), person.name]);
  }
  const lines = times.map((time) => {
    const yourDay = formatDate(time.start, yourZone, region);
    const theirs = [...zones].map(([zone, who]) => {
      const day = formatDate(time.start, zone, region);
      const whom = people.length === 1 ? "you" : listText(who);
      return `${day === yourDay ? "" : `${day}, `}${formatSpan(time, zone, region)} for ${whom}`;
    });
    const mine = `- ${yourDay}, ${formatSpan(time, yourZone, region)} for me`;
    return theirs.length > 0 ? `${mine} (${theirs.join("; ")})` : mine;
  });
  const ask =
    times.length === 1 ? "Would this work for a call?" : "Would one of these work for a call?";
  const greeting = people.length === 1 ? `Hi ${people[0]?.name ?? ""}!` : "Hi all!";
  return [`${greeting} ${ask}`, ...lines].join("\n");
}
