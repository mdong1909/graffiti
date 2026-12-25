import { zonedTime } from "../schedules/schedule.ts";
import {
  MONTH_NAMES,
  RANGE_DASH,
  dateLabel,
  dayRangeLabel,
  timeOfDayLabel,
  timeRangeLabel,
  wallClock,
  zoneOffsetMinutes,
} from "./time.ts";
import type { Clock } from "./time.ts";

/** Two moments, in milliseconds: from `from` up to, not including, `before`. */
export interface MomentRange {
  from: number;
  before: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Dec 18, 9:12 AM", a moment as a field shows it for someone to change (`parseMoment`). */
export function momentText(at: number, now: number, clock: Clock): string {
  return `${dateLabel(at, now, clock)}, ${timeOfDayLabel(at, clock)}`;
}

/**
 * A range in as few words as it needs: "9:12–10:04 AM" today, "Dec 14, 9:12–10:04 AM" on another
 * day (or with `day`), "Dec 3–9" for whole days, and both ends in full across midnight.
 */
export function momentRangeLabel(
  range: MomentRange,
  now: number,
  clock: Clock,
  { day = false } = {},
): string {
  const from = wallClock(range.from, clock.timeZone);
  // A range that ends at midnight ends with the day before it.
  const last = wallClock(range.before - 1, clock.timeZone);
  if (isMidnight(range.from, clock) && isMidnight(range.before, clock)) {
    return dayRangeLabel(range.from, range.before - 1, now, clock);
  }
  if (from.date === last.date) {
    const times = timeRangeLabel(range.from, range.before, clock);
    return day || from.date !== wallClock(now, clock.timeZone).date
      ? `${dateLabel(range.from, now, clock)}, ${times}`
      : times;
  }
  return `${momentText(range.from, now, clock)}${RANGE_DASH}${momentText(range.before, now, clock)}`;
}

/** Whether `at` is midnight to the millisecond: a wall clock reads 12:00 for the whole minute. */
function isMidnight(at: number, clock: Clock): boolean {
  return at % MINUTE === 0 && wallClock(at, clock.timeZone).minutes === 0;
}

/** A day as any region writes it, and a time of day, either of them alone or both. */
const DAY_PATTERNS: ReadonlyArray<RegExp> = [
  /^(?<year>\d{4})-(?<month>\d{1,2})-(?<day>\d{1,2})/,
  /^(?<name>[a-z]{3,9})\.? (?<day>\d{1,2})(?:,? (?<year>\d{4}))?(?![\d:])/i,
  /^(?<day>\d{1,2}) (?<name>[a-z]{3,9})\.?(?: (?<year>\d{4}))?(?![\d:])/i,
];
const TIME_PATTERN =
  /^(?<hour>\d{1,2})(?::(?<minute>\d{2})(?::(?<second>\d{2})(?:\.(?<fraction>\d+))?)?)?\s*(?<half>[ap]m)?$/i;
/** A timestamp that names its own zone, as logs and alerts write one. */
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:z|[+-]\d{2}:?\d{2})$/i;

/**
 * What someone typed or pasted for a moment: "Dec 18, 9:12 AM" in any region's order, a day or a
 * time alone, "now", or a timestamp. A day alone starts at midnight, a time alone is today's, and
 * a day with no year is the last one there was. Null for anything else. A timestamp keeps its own
 * zone, and everything else is in the clock's.
 */
export function parseMoment(text: string, now: number, clock: Clock): number | null {
  const words = text.trim();
  if (/^now$/i.test(words)) {
    return now;
  }
  if (STAMP.test(words)) {
    const at = Date.parse(words);
    return Number.isNaN(at) ? null : at;
  }
  const today = wallClock(now, clock.timeZone);
  const day = DAY_PATTERNS.map((pattern) => pattern.exec(words)).find((match) => match !== null);
  const rest = words.slice(day?.[0].length ?? 0).replace(/^(?:,?\s+|T)/i, "");
  const time = TIME_PATTERN.exec(rest);
  // A number alone is neither: "18" could be the day or the hour.
  if (
    (!day && !time) ||
    (rest !== "" && !time) ||
    (time && !time.groups?.minute && !time.groups?.half)
  ) {
    return null;
  }
  const hour = Number(time?.groups?.hour ?? 0);
  const minute = Number(time?.groups?.minute ?? 0);
  const second = Number(time?.groups?.second ?? 0);
  const milliseconds = Number((time?.groups?.fraction ?? "").slice(0, 3).padEnd(3, "0"));
  const half = time?.groups?.half?.toLowerCase();
  if (minute > 59 || second > 59 || (half ? hour < 1 || hour > 12 : hour > 23)) {
    return null;
  }
  const month = day ? monthOf(day.groups) : today.month;
  const date = day ? Number(day.groups?.day) : today.day;
  const year = Number(day?.groups?.year ?? today.year);
  if (month === null || !isDate(year, month, date)) {
    return null;
  }
  const at = (inYear: number) =>
    zonedTime(
      {
        year: inYear,
        month,
        day: date,
        hour: half ? (hour % 12) + (half === "pm" ? 12 : 0) : hour,
        minute,
      },
      clock.timeZone,
    ) +
    second * 1000 +
    milliseconds;
  // "Dec 30" typed on January 2 is the one just gone.
  return day && !day.groups?.year && at(year) > now + DAY ? at(year - 1) : at(year);
}

function monthOf(day: Record<string, string> | undefined): number | null {
  if (!day?.name) {
    return Number(day?.month);
  }
  const name = day.name.toLowerCase();
  const index = MONTH_NAMES.findIndex((each) => each.toLowerCase().startsWith(name));
  return index === -1 ? null : index + 1;
}

/** Whether the calendar has it: not February 30. */
function isDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** A zone by its city and how far it is from GMT at `at`: "Chicago, GMT−6". */
export function zoneCityLabel(timeZone: string, at: number): string {
  const offset = zoneOffsetMinutes(timeZone, at);
  if (timeZone === "UTC") {
    return timeZone;
  }
  const hours = Math.floor(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  const city = (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ");
  return `${city}, GMT${offset < 0 ? "−" : "+"}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}
