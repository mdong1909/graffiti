/**
 * How Graffiti says when: five kinds of time, each with a short form for lists and a form for
 * sentences, plus the exact time for tips.
 *
 * - A moment (`momentLabel`, `momentSentence`): when something happened or will.
 * - An age (`ageSentence`): how long ago something happened, when that matters more than the day.
 * - A day (`dayLabel`, `daySentence`): a date with no time of day.
 * - A time of day (`clockLabel`, `timeOfDayLabel`, `hourLabel`): when the clock time itself matters.
 * - A duration (`formatDuration`, `durationSentence`): how long something ran.
 * - A range (`timeRangeLabel`, `dayRangeLabel`, `dateRangeText`): from one time or day to another.
 *
 * Pure functions of `at`, `now` and the reader's clock: their zone, and their region
 * (`RegionFormats`, from the saved appearance), which says whether the clock has 12 or 24 hours,
 * which way round dates go, and which day starts the week. Dates are put together here from their
 * numbers rather than left to a locale, so the server and every browser write each label the same.
 * The words (month and weekday names, "yesterday") stay English, the language the copy is written
 * in. `exactLabel` names the zone, which the Worker and browsers write differently, so it belongs
 * only in a tip, never in server-rendered text.
 *
 * With `@graffiti/shared/format/format.js`, this is the only code that calls `Intl` (a lint rule,
 * `graffiti/no-intl`, fails it anywhere else), so it also holds the time zone lookups.
 */

import { DEFAULT_APPEARANCE } from "../theme/appearance.ts";
import type { RegionFormats } from "../theme/appearance.ts";
import { keepLatest } from "../utils/keep-latest.ts";

export type { RegionFormats };

/** The reader's IANA time zone and how they write times and dates (`useTimeClock()`). */
export interface Clock {
  timeZone: string;
  region: RegionFormats;
  /**
   * @deprecated Never read: times and dates follow `region`. Kept so a clock an app still builds
   * with it type-checks.
   */
  locale?: string | undefined;
}

/**
 * The clock for text written with no reader, like an event's line or a search result's subtitle:
 * the default region's formats, in UTC.
 */
export const SERVER_CLOCK: Clock = { timeZone: "UTC", region: DEFAULT_APPEARANCE.region };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The months' English names, January first. */
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** A weekday as the wall clock gives it: "Sun" to "Sat". */
export type Weekday = "Sun" | "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";

const SHORT_WEEKDAYS: ReadonlyArray<Weekday> = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** What a clock on the wall in one zone reads at a moment. */
export interface WallClock {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
  weekday: Weekday;
  /** 0 to 23. */
  hour: number;
  minute: number;
  /** Minutes past midnight. */
  minutes: number;
  /** `YYYY-MM-DD`, as a date input writes it. */
  date: string;
  /** `HH:MM` on a 24-hour clock, as a time input writes it. */
  time: string;
}

const getWallFormat = keepLatest<Intl.DateTimeFormat>(100);

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * What the wall clock in `timeZone` reads at `at`. Throws a `RangeError` for a zone the runtime
 * doesn't know; check one from outside with `timeZoneId` first.
 */
export function wallClock(at: number, timeZone: string): WallClock {
  const format = getWallFormat(
    timeZone,
    () =>
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "numeric",
        day: "numeric",
        weekday: "short",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      }),
  );
  const parts = format.formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  return {
    year,
    month,
    day,
    weekday: SHORT_WEEKDAYS.find((name) => name === get("weekday")) ?? "Sun",
    hour,
    minute,
    minutes: hour * 60 + minute,
    date: `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}`,
    time: `${pad(hour)}:${pad(minute)}`,
  };
}

/** Days since the epoch, counted in `timeZone`, so "today" is the reader's today. */
export function dayNumber(at: number, timeZone: string): number {
  const { year, month, day } = wallClock(at, timeZone);
  return Math.floor(Date.UTC(year, month - 1, day) / DAY);
}

/** Calendar days from `at` to `now` in the reader's zone: 1 is yesterday, -1 tomorrow. */
function daysBetween(at: number, now: number, timeZone: string): number {
  return dayNumber(now, timeZone) - dayNumber(at, timeZone);
}

function sameYear(a: number, b: number, timeZone: string): boolean {
  return wallClock(a, timeZone).year === wallClock(b, timeZone).year;
}

/** The weekday as a number, 0 for Sunday. */
function weekdayIndex(wall: WallClock): number {
  return SHORT_WEEKDAYS.indexOf(wall.weekday);
}

/** `wall`'s time: "3:04 PM" or "15:04"; `short` leaves ":00" off the hour on a 12-hour clock. */
function writeTime(wall: WallClock, region: RegionFormats, short = false): string {
  if (region.time === "24") {
    return wall.time;
  }
  return `${writeHour(wall, short)} ${wall.hour < 12 ? "AM" : "PM"}`;
}

/** The 12-hour clock's hour and minutes, without AM or PM: "3:04", or "3" when `short` allows. */
function writeHour(wall: WallClock, short: boolean): string {
  const hour = wall.hour % 12 || 12;
  return short && wall.minute === 0 ? String(hour) : `${hour}:${pad(wall.minute)}`;
}

/** Which parts of a date to write: the weekday, the month's name, and the year. */
export interface DateParts {
  weekday?: "short" | "long" | undefined;
  /** "Dec" (the default) or "December". A year-first date writes the month as digits. */
  month?: "short" | "long" | undefined;
  /** A year-first date always has it. */
  year?: boolean | undefined;
}

function monthName(wall: WallClock, width: "short" | "long"): string {
  const name = MONTH_NAMES[wall.month - 1] ?? "";
  return width === "short" ? name.slice(0, 3) : name;
}

function weekdayName(wall: WallClock, width: "short" | "long"): string {
  const name = WEEKDAYS[weekdayIndex(wall)] ?? "";
  return width === "short" ? name.slice(0, 3) : name;
}

/** `wall`'s date without a weekday, in the region's order. */
function writeDay(wall: WallClock, region: RegionFormats, month: "short" | "long", year: boolean) {
  switch (region.date) {
    case "ymd":
      return wall.date;
    case "dmy":
      return `${wall.day} ${monthName(wall, month)}${year ? ` ${wall.year}` : ""}`;
    case "mdy":
      return `${monthName(wall, month)} ${wall.day}${year ? `, ${wall.year}` : ""}`;
  }
}

/** A weekday before a date: "Sat, Dec 12" month first, "Sat 12 Dec" and "Sat 2026-12-12" otherwise. */
function withWeekday(
  wall: WallClock,
  region: RegionFormats,
  width: "short" | "long",
  date: string,
) {
  return `${weekdayName(wall, width)}${region.date === "mdy" ? "," : ""} ${date}`;
}

/**
 * A date with the parts asked for, in the reader's order: "Dec 15, 2026", "15 Dec 2026", or
 * "2026-12-15", and with `weekday`, "Tue, Dec 15", "Tue 15 Dec", or "Tue 2026-12-15". For a date
 * that none of the labels writes; prefer `dateLabel`, `dayLabel`, or `dayHeading`.
 */
export function dateText(at: number, clock: Clock, parts: DateParts = {}): string {
  const wall = wallClock(at, clock.timeZone);
  const date = writeDay(wall, clock.region, parts.month ?? "short", parts.year ?? false);
  return parts.weekday ? withWeekday(wall, clock.region, parts.weekday, date) : date;
}

/** The weekday alone: "Thu", or with `long`, "Thursday". */
export function weekdayLabel(at: number, clock: Clock, width: "short" | "long" = "short"): string {
  return weekdayName(wallClock(at, clock.timeZone), width);
}

/**
 * A day, short, for a list: "Today", "Yesterday", "Tomorrow", the weekday within a week ("Thu"),
 * then the date ("Dec 20", or "Dec 20, 2025" outside this year).
 */
export function dayLabel(at: number, now: number, clock: Clock): string {
  const days = daysBetween(at, now, clock.timeZone);
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Yesterday";
  }
  if (days === -1) {
    return "Tomorrow";
  }
  if (Math.abs(days) < 7) {
    return weekdayLabel(at, clock);
  }
  return dateLabel(at, now, clock);
}

const relative = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });

/**
 * A day in a sentence: "today", "yesterday", "tomorrow", then "on Dec 20", or "on Dec 20, 2025"
 * outside this year.
 */
export function daySentence(at: number, now: number, clock: Clock): string {
  const days = daysBetween(at, now, clock.timeZone);
  if (Math.abs(days) <= 1) {
    return relative.format(-days, "day");
  }
  return `on ${dateLabel(at, now, clock)}`;
}

/**
 * A moment on the calendar day `day` (`YYYY-MM-DD`) in `timeZone`, so a date with no time of
 * day (a first day, a due date) can go through `CalendarDate` or `dayHeading`, which read a
 * moment in the reader's zone. Noon UTC falls on that day from UTC-12 to UTC+11; further east
 * it's already the next day, so it steps back one. `null` when `day` isn't a date.
 */
export function calendarDayAt(day: string | null | undefined, timeZone: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!match) {
    return null;
  }
  const noon = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return noon - (dayNumber(noon, timeZone) - Math.floor(noon / DAY)) * DAY;
}

/**
 * A moment, short, for a list: "just now" under a minute, then "5m" and "3h" within a day, then
 * the day as `dayLabel` says it. The future reads "in 20m", "in 3h", then the day.
 */
export function momentLabel(at: number, now: number, clock: Clock): string {
  const ago = now - at;
  const size = Math.abs(ago);
  if (size < MINUTE) {
    return "just now";
  }
  if (size < DAY) {
    const amount = size < HOUR ? `${Math.floor(size / MINUTE)}m` : `${Math.floor(size / HOUR)}h`;
    return ago > 0 ? amount : `in ${amount}`;
  }
  return dayLabel(at, now, clock);
}

/** Whether `momentLabel` says how long ago `at` was ("5m", "3h"), so "ago" can follow it. */
export function isAge(at: number, now: number): boolean {
  return now - at >= MINUTE && now - at < DAY;
}

/** Whether `at` was in the last 10 minutes, or is this minute. */
export function isFresh(at: number, now: number): boolean {
  return now - at > -MINUTE && now - at < 10 * MINUTE;
}

/**
 * A moment in a sentence: "just now", "5 minutes ago", "3 hours ago", "yesterday", "on Monday"
 * within a week, then "on Dec 13" ("on Dec 13, 2025" outside this year). The future reads
 * "in 20 minutes", "tomorrow", "on Thursday".
 */
export function momentSentence(at: number, now: number, clock: Clock): string {
  const ago = now - at;
  const size = Math.abs(ago);
  const sign = ago > 0 ? -1 : 1;
  if (size < MINUTE) {
    return "just now";
  }
  if (size < HOUR) {
    return relative.format(sign * Math.floor(size / MINUTE), "minute");
  }
  if (size < DAY) {
    return relative.format(sign * Math.floor(size / HOUR), "hour");
  }
  const days = daysBetween(at, now, clock.timeZone);
  if (Math.abs(days) === 1) {
    return relative.format(-days, "day");
  }
  if (Math.abs(days) < 7) {
    return `on ${weekdayLabel(at, clock, "long")}`;
  }
  return daySentence(at, now, clock);
}

/**
 * An age in a sentence, for when how old something is matters more than the day it happened
 * (a page's last edit): within a week it reads as `momentSentence` does ("3 hours ago",
 * "yesterday", "on Monday"), then "2 weeks ago", "5 months ago", and "3 years ago", never the
 * date, which belongs in the tip.
 */
export function ageSentence(at: number, now: number, clock: Clock): string {
  const days = Math.floor((now - at) / DAY);
  if (days < 7) {
    return momentSentence(at, now, clock);
  }
  if (days < 30) {
    return relative.format(-Math.floor(days / 7), "week");
  }
  if (days < 365) {
    return relative.format(-Math.min(11, Math.max(1, Math.floor(days / 30.44))), "month");
  }
  return relative.format(-Math.floor(days / 365), "year");
}

/**
 * The time of day alone, on the reader's clock: "3:42 PM", or "15:42" on a 24-hour one. Without its
 * `period`, "3:42", where a time beside it already says AM or PM.
 */
export function timeOfDayLabel(at: number, clock: Clock, { period = true } = {}): string {
  const wall = wallClock(at, clock.timeZone);
  return period || clock.region.time === "24"
    ? writeTime(wall, clock.region)
    : writeHour(wall, false);
}

/**
 * The time of day as short as it reads, for an axis or a picker: "3 PM" on the hour and
 * "3:30 PM" off it, or "15:00" and "15:30" on a 24-hour clock, which always has minutes.
 */
export function hourLabel(at: number, clock: Clock): string {
  return writeTime(wallClock(at, clock.timeZone), clock.region, true);
}

/**
 * A time of day with as much of the day as it needs: "3:42 PM" today, "Tue 9:00 AM" within a
 * week, "Dec 20, 9:00 AM" beyond.
 */
export function clockLabel(at: number, now: number, clock: Clock): string {
  const time = timeOfDayLabel(at, clock);
  const days = daysBetween(at, now, clock.timeZone);
  if (days === 0) {
    return time;
  }
  if (Math.abs(days) < 7) {
    return `${weekdayLabel(at, clock)} ${time}`;
  }
  return `${dateLabel(at, now, clock)}, ${time}`;
}

/**
 * The exact moment with its zone, for a tip: "Sat, Dec 13, 2026, 6:00 PM PST". The Worker and
 * browsers write zone names differently ("GMT+0" and "GMT"), so only ever render this in the
 * browser, as a tip does on hover.
 */
export function exactLabel(at: number, clock: Clock): string {
  const zone = new Intl.DateTimeFormat("en-US", {
    timeZone: clock.timeZone,
    timeZoneName: "short",
  })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value;
  const date = dateText(at, clock, { weekday: "short", year: true });
  return `${date}, ${timeOfDayLabel(at, clock)}${zone ? ` ${zone}` : ""}`;
}

/** A whole day, for a day's tip: "Saturday, December 20, 2026". */
export function fullDayLabel(at: number, clock: Clock): string {
  return dateText(at, clock, { weekday: "long", month: "long", year: true });
}

/**
 * A heading between days in a list: "Today", "Yesterday", the weekday within a week
 * ("Wednesday"), then "Mon, Dec 1" ("Mon, Dec 1, 2025" outside this year).
 */
export function dayHeading(at: number, now: number, clock: Clock): string {
  const days = daysBetween(at, now, clock.timeZone);
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Yesterday";
  }
  if (days > 1 && days < 7) {
    return weekdayLabel(at, clock, "long");
  }
  return dateText(at, clock, { weekday: "short", year: !sameYear(at, now, clock.timeZone) });
}

/** A run of items from one day, as `splitByDay` gives them. */
export interface DayRun<T> {
  /** The day in the reader's zone (`YYYY-MM-DD`), or null for items with no time. */
  day: string | null;
  /** Its first item's time, for the day's heading (`DayGroup` in `@graffiti/ui`), or null. */
  at: number | null;
  items: Array<T>;
}

/**
 * A list, in the order it comes, split where the day changes in the reader's zone, so each day can
 * go under its own heading (`DayGroup` in `@graffiti/ui`). Items with no time are a run of their own.
 */
export function splitByDay<T>(
  items: ReadonlyArray<T>,
  atOf: (item: T) => number | null | undefined,
  timeZone: string,
): Array<DayRun<T>> {
  const runs: Array<DayRun<T>> = [];
  for (const item of items) {
    const at = atOf(item) ?? null;
    const day = at === null ? null : wallClock(at, timeZone).date;
    const last = runs.at(-1);
    if (last?.day === day) {
      last.items.push(item);
    } else {
      runs.push({ day, at, items: [item] });
    }
  }
  return runs;
}

/**
 * A day as a date: "Dec 9" within the reader's current year, "Dec 9, 2021" outside it, in the
 * past or the future. For a date that can be any age, like when a page was last edited.
 */
export function dateLabel(at: number, now: number, clock: Clock): string {
  return dateText(at, clock, { year: !sameYear(at, now, clock.timeZone) });
}

/** "45s", "42m", "2h 10m", "3d 4h": how long something has run, in two units at most. */
export function formatDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / MINUTE);
  if (minutes < 1) {
    return `${Math.max(0, Math.floor(ms / 1000))}s`;
  }
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
}

/** `count` and its unit, plural unless one. Durations in words never reach a thousand. */
function units(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/**
 * How long something took or has waited, in words, in its largest whole unit: "less than a
 * minute", "21 minutes", "3 hours", "2 days". For a sentence; `formatDuration` is the short form.
 */
export function durationSentence(ms: number): string {
  const minutes = Math.floor(ms / MINUTE);
  if (minutes < 1) {
    return "less than a minute";
  }
  if (minutes < 60) {
    return units(minutes, "minute");
  }
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? units(hours, "hour") : units(Math.floor(hours / 24), "day");
}

/**
 * The dash between a range's ends: an en dash between hair spaces, close enough that the range
 * reads as one thing ("3\u200a–\u200a4 PM") without the ends running together.
 */
export const RANGE_DASH = "\u200a–\u200a";

/**
 * The times of day from `start` to `end` on the reader's clock: "3–4 PM", "8:30 AM–5:30 PM",
 * and "9:30–10:00 AM" with minutes on both ends when either is off the hour; a 24-hour clock
 * always has minutes ("15:00–16:00"). Across midnight each end is written alone ("11 PM–1 AM");
 * say the day elsewhere.
 */
export function timeRangeLabel(start: number, end: number, clock: Clock): string {
  const from = wallClock(start, clock.timeZone);
  const to = wallClock(end, clock.timeZone);
  if (clock.region.time === "24") {
    return `${from.time}${RANGE_DASH}${to.time}`;
  }
  const short = from.minute === 0 && to.minute === 0;
  const sharedPeriod = from.date === to.date && from.hour < 12 === to.hour < 12;
  const first = sharedPeriod ? writeHour(from, short) : writeTime(from, clock.region, short);
  return `${first}${RANGE_DASH}${writeTime(to, clock.region, short)}`;
}

/**
 * The days from `start` to `end` on the reader's calendar, short: "Dec 8–14", "Nov 24–Dec 7",
 * with the year when either end is outside `now`'s ("Dec 28, 2026–Jan 3, 2027").
 */
export function dayRangeLabel(start: number, end: number, now: number, clock: Clock): string {
  const thisYear = sameYear(start, now, clock.timeZone) && sameYear(end, now, clock.timeZone);
  return dateRangeText(start, end, clock, { year: !thisYear });
}

/**
 * The days from `start` to `end`, sharing the month and year where the ends share them: "Dec
 * 8–14", "Nov 24–Dec 7", "8–14 Dec", and with `month: "long"` and `year`, "September 28–October
 * 5, 2026". Ends in different years always have them; year-first dates write both ends in full
 * ("2026-12-08–2026-12-14").
 */
export function dateRangeText(
  start: number,
  end: number,
  clock: Clock,
  parts: Omit<DateParts, "weekday"> = {},
): string {
  const { region, timeZone } = clock;
  const from = wallClock(start, timeZone);
  const to = wallClock(end, timeZone);
  const month = parts.month ?? "short";
  const year = (parts.year ?? false) || from.year !== to.year;
  if (from.date === to.date) {
    return writeDay(from, region, month, year);
  }
  if (region.date === "ymd" || from.year !== to.year) {
    return `${writeDay(from, region, month, year)}${RANGE_DASH}${writeDay(to, region, month, year)}`;
  }
  const sameMonth = from.month === to.month;
  if (region.date === "dmy") {
    const first = sameMonth ? String(from.day) : writeDay(from, region, month, false);
    return `${first}${RANGE_DASH}${writeDay(to, region, month, year)}`;
  }
  const last = sameMonth ? String(to.day) : writeDay(to, region, month, false);
  return `${writeDay(from, region, month, false)}${RANGE_DASH}${last}${year ? `, ${to.year}` : ""}`;
}

/** The day each week starts on as a number, 0 for Sunday, as Mantine's calendars take it. */
export function firstDayOfWeek(region: Pick<RegionFormats, "week">): 0 | 1 | 6 {
  return region.week === "monday" ? 1 : region.week === "saturday" ? 6 : 0;
}

/** Days from the start of the reader's week to `at`'s day, 0 to 6. */
export function daysIntoWeek(at: number, clock: Clock): number {
  return (weekdayIndex(wallClock(at, clock.timeZone)) - firstDayOfWeek(clock.region) + 7) % 7;
}

/** The IANA zone the browser (or the runtime) is set to. */
export function deviceTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * `zone` as the runtime names it ("Asia/Calcutta" stays as written, "utc" becomes "UTC"), or
 * `null` when it isn't a zone the runtime knows.
 */
export function timeZoneId(zone: string | null | undefined): string | null {
  if (!zone || zone.length > 64) {
    return null;
  }
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

/**
 * The reader's zone as the server knows it, so dates read the same in the server's HTML as in
 * their browser. `TimeProvider` saves the browser's zone in a cookie (`clockCookie`), which the
 * server reads on each request with `readClockCookie`; before it's set, the server goes by a zone
 * the app picks, or UTC.
 */
export interface ServerClock {
  timeZone: string;
}

/** The `document.cookie` assignment that keeps `clock`'s zone in the cookie `name` for a year. */
export function clockCookie(name: string, clock: ServerClock): string {
  return `${name}=${encodeURIComponent(clock.timeZone)}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * The zone in a request's cookie `name` when it's one the runtime knows, otherwise `fallback`. A value
 * holding `locale|timeZone`, as Graffiti's cookie once did, reads its last part.
 */
export function readClockCookie(
  cookieHeader: string | null | undefined,
  name: string,
  fallback = "UTC",
): ServerClock {
  const raw = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  let decoded = "";
  try {
    decoded = raw ? decodeURIComponent(raw) : "";
  } catch {
    // A mangled cookie counts as none.
  }
  return { timeZone: timeZoneId(decoded.split("|").at(-1)) ?? fallback };
}

/** Every zone the runtime lists, by canonical name only ("Asia/Calcutta", not "Asia/Kolkata"). */
export function timeZoneIds(): ReadonlyArray<string> {
  return Intl.supportedValuesOf?.("timeZone") ?? [];
}

/**
 * The runtime's English name for a zone at `at`, with no offset: "Central Time", "Japan Standard
 * Time"; "GMT+05:45" for a zone it has no name for.
 */
export function timeZoneName(iana: string, at: number): string | undefined {
  return new Intl.DateTimeFormat("en-US", { timeZone: iana, timeZoneName: "longGeneric" })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value;
}

/** Minutes east of GMT that `iana` is at `when`, daylight saving included. */
export function zoneOffsetMinutes(iana: string, when: number): number {
  const label =
    new Intl.DateTimeFormat("en-US", { timeZone: iana, timeZoneName: "longOffset" })
      .formatToParts(when)
      .find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(label);
  return match ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
}
