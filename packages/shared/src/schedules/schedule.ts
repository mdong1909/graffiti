import { z } from "zod";

import { timeZoneId, wallClock } from "../time/time.ts";

/** How often a schedule repeats. */
export type ScheduleRepeat = "hour" | "day" | "weekday" | "week";

export const SCHEDULE_REPEATS: ReadonlyArray<ScheduleRepeat> = ["hour", "day", "weekday", "week"];

/**
 * A time a person picks for something to happen again and again: every hour, every day, weekdays
 * or one day a week, at a time of day in their own time zone.
 */
export interface Schedule {
  repeat: ScheduleRepeat;
  /** The time of day, `HH:MM` on a 24-hour clock. Every hour uses only its minutes. */
  at: string;
  /** The day of a weekly schedule, 0 for Sunday to 6 for Saturday. */
  day?: number | undefined;
  /** The IANA time zone the time is in: `Europe/London`. */
  timeZone: string;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const scheduleSchema = z
  .object({
    repeat: z.enum(["hour", "day", "weekday", "week"]),
    at: z.string().regex(TIME, "A time like 09:00"),
    day: z.number().int().min(0).max(6).optional(),
    timeZone: z
      .string()
      .refine((zone) => timeZoneId(zone) !== null, "A time zone like Europe/London"),
  })
  .refine((schedule) => schedule.repeat !== "week" || schedule.day !== undefined, {
    message: "A weekly schedule needs a day",
    path: ["day"],
  });

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** A local date and time of day, with no time zone. */
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/** The local date and time at `at` in `timeZone`. */
function wallTimeAt(at: number, timeZone: string): WallTime {
  const { year, month, day, hour, minute } = wallClock(at, timeZone);
  return { year, month, day, hour, minute };
}

function asUtc(wall: WallTime): number {
  return Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
}

/** How far `timeZone` is ahead of UTC at `at`, in ms. */
function offsetAt(at: number, timeZone: string): number {
  const minute = Math.floor(at / 60_000) * 60_000;
  return asUtc(wallTimeAt(minute, timeZone)) - minute;
}

/**
 * The moment a local time happens in `timeZone`. A time the clocks skip moves forward by the
 * skipped length (2:30 on a spring-forward night is 3:30), and a time that happens twice is the
 * first of the two, as Temporal's `compatible` disambiguation does.
 */
export function zonedTime(wall: WallTime, timeZone: string): number {
  const utc = asUtc(wall);
  const before = offsetAt(utc - DAY_MS, timeZone);
  const after = offsetAt(utc + DAY_MS, timeZone);
  const matches = [utc - before, utc - after].filter(
    (at) => asUtc(wallTimeAt(at, timeZone)) === utc,
  );
  // Skipped: read the time with the offset from before the change, which lands after it.
  return matches.length > 0 ? Math.min(...matches) : utc - before;
}

function parseTime(at: string) {
  const [hour = "0", minute = "0"] = at.split(":");
  return { hour: Number(hour), minute: Number(minute) };
}

function runsOnDay(schedule: Schedule, weekday: number): boolean {
  switch (schedule.repeat) {
    case "hour":
    case "day":
      return true;
    case "weekday":
      return weekday >= 1 && weekday <= 5;
    case "week":
      return weekday === schedule.day;
  }
}

/**
 * The next `count` times `schedule` runs after `after`, in ms, earliest first. Each is right
 * across daylight saving changes: a time the clocks skip runs once, later by the skipped length,
 * and a time that happens twice runs once, the first time.
 */
export function nextRuns(schedule: Schedule, after: number, count: number): Array<number> {
  const { hour, minute } = parseTime(schedule.at);
  const hours =
    schedule.repeat === "hour" ? Array.from({ length: 24 }, (_, index) => index) : [hour];
  const start = wallTimeAt(after, schedule.timeZone);
  const runs = new Set<number>();
  // Eight days finds a weekly run; the margin covers a day lost to a clock change.
  for (let offset = 0; offset <= 8 && runs.size < count; offset++) {
    const date = new Date(Date.UTC(start.year, start.month - 1, start.day + offset));
    if (!runsOnDay(schedule, date.getUTCDay())) {
      continue;
    }
    for (const each of hours) {
      const at = zonedTime(
        {
          year: date.getUTCFullYear(),
          month: date.getUTCMonth() + 1,
          day: date.getUTCDate(),
          hour: each,
          minute,
        },
        schedule.timeZone,
      );
      if (at > after) {
        runs.add(at);
      }
    }
  }
  const sorted = [...runs].sort((a, b) => a - b);
  return sorted.length >= count || sorted.length === 0
    ? sorted.slice(0, count)
    : [...sorted, ...nextRuns(schedule, sorted.at(-1) ?? after, count - sorted.length)];
}

/** The next time `schedule` runs after `after`, in ms. */
export function nextRun(schedule: Schedule, after: number): number {
  const [next] = nextRuns(schedule, after, 1);
  if (next === undefined) {
    throw new Error(`No run found for ${JSON.stringify(schedule)}`);
  }
  return next;
}
