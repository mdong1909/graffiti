import { WORKING_HOURS } from "../people/timeZone.ts";
import { daysIntoWeek, wallClock } from "../time/time.ts";
import type { Clock } from "../time/time.ts";
import { zonedTime } from "./schedule.ts";

const DAY = 24 * 60 * 60_000;
const FRIDAY = 5;

/** A calendar day, `YYYY-MM-DD`, `days` after `date`. */
function dayAfter(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** The moment it's `time` (`HH:MM`) on `date` (`YYYY-MM-DD`) in `timeZone`. */
export function momentOn(date: string, time: string, timeZone: string): number {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  return zonedTime({ year, month, day, hour, minute }, timeZone);
}

/**
 * The times someone most often gives something to be done by: the end of today, tomorrow morning, and
 * the end of the week, soonest first, each still to come. The last is always there.
 */
export function deadlinePresets(now: number, timeZone: string): Array<number> {
  const { date } = wallClock(now, timeZone);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const friday = momentOn(dayAfter(date, (FRIDAY - weekday + 7) % 7), "17:00", timeZone);
  return [
    momentOn(date, "18:00", timeZone),
    momentOn(dayAfter(date, 1), "10:00", timeZone),
    friday > now ? friday : momentOn(dayAfter(date, 7), "17:00", timeZone),
  ]
    .filter((at) => at > now)
    .toSorted((a, b) => a - b);
}

/** The two weeks to pick a day from, `YYYY-MM-DD`: this week and the next, or from `at`'s when that's later. */
export function fortnightOf(at: number, now: number, clock: Clock): Array<string> {
  const weekOf = (moment: number) =>
    dayAfter(wallClock(moment, clock.timeZone).date, -daysIntoWeek(moment, clock));
  const start = weekOf(now);
  const first = wallClock(at, clock.timeZone).date > dayAfter(start, 13) ? weekOf(at) : start;
  return Array.from({ length: 14 }, (_, index) => dayAfter(first, index));
}

/** Whether `at` is in the working hours of a weekday in `timeZone`. */
export function isInWorkingHours(at: number, timeZone: string): boolean {
  const { weekday, minutes } = wallClock(at, timeZone);
  return (
    weekday !== "Sat" &&
    weekday !== "Sun" &&
    minutes >= WORKING_HOURS.WORK_START &&
    minutes < WORKING_HOURS.WORK_END
  );
}
