import { zonedTime } from "./schedules/schedule.ts";
import type { MomentRange } from "./time/momentRange.ts";
import { calendarDayAt } from "./time/time.ts";

/** How far back a list goes, as the address and the toolbar write it: 7 days, or `any` time. */
export type ListWindow = "1h" | "6h" | "1d" | "3d" | "7d" | "2w" | "30d" | "90d" | "any";

/** Days picked by hand, `YYYY-MM-DD` on the reader's calendar, both included. */
export interface ListDateRange {
  from: string;
  to: string;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const WINDOW_MS: Record<Exclude<ListWindow, "any">, number> = {
  "1h": HOUR,
  "6h": 6 * HOUR,
  "1d": DAY,
  "3d": 3 * DAY,
  "7d": 7 * DAY,
  "2w": 14 * DAY,
  "30d": 30 * DAY,
  "90d": 90 * DAY,
};

/** `range` as days, or null when an end isn't a day there is or they're the wrong way around. */
export function listDateRange(from: string, to: string): ListDateRange | null {
  return isDay(from) && isDay(to) && from <= to ? { from, to } : null;
}

/** Whether `text` is a day that exists. JavaScript reads February 31 as March 3, so it has to read back as itself. */
function isDay(text: string): boolean {
  const at = calendarDayAt(text, "UTC") === null ? Number.NaN : Date.parse(text);
  return !Number.isNaN(at) && new Date(at).toISOString().startsWith(text);
}

/**
 * A list's dates as its address writes them: `7d`, `2026-12-01..2026-12-18` for days, and
 * `2026-12-18T15:12Z..2026-12-18T16:04Z` for exact times, which are the same for everyone who opens
 * the link.
 */
export function listDatesText(dates: ListWindow | ListDateRange | MomentRange): string {
  if (typeof dates === "string") {
    return dates;
  }
  return "to" in dates
    ? `${dates.from}..${dates.to}`
    : `${stampOf(dates.from)}..${stampOf(dates.before)}`;
}

/** A moment in UTC, without the seconds and milliseconds it has none of. */
function stampOf(at: number): string {
  return new Date(at).toISOString().replace(/(?::00)?\.000Z$/, "Z");
}

/** The exact times an address asks for, or one of `presets`; null for anything else. */
export function parseListTimes<T extends ListWindow>(
  text: string | null,
  presets: ReadonlyArray<T>,
): T | MomentRange | null {
  const [from = Number.NaN, before = Number.NaN] = (text ?? "")
    .split("..")
    .map((stamp) => (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(stamp) ? Date.parse(stamp) : Number.NaN));
  return presets.find((preset) => preset === text) ?? (from < before ? { from, before } : null);
}

/** The dates an address asks for: one of `presets` or a range of days; null for anything else. */
export function parseListDates<T extends ListWindow>(
  text: string | null,
  presets: ReadonlyArray<T>,
): T | ListDateRange | null {
  const [from = "", to = ""] = (text ?? "").split("..");
  return presets.find((preset) => preset === text) ?? listDateRange(from, to);
}

/** The moments a list's dates cover: from `from` up to, not including, `before`. Null is no limit. */
export interface ListDatesSpan {
  from: number | null;
  before: number | null;
}

/**
 * The moments a list's dates cover, for a reader in `timeZone`. A picked day runs from one
 * midnight to the next, however long the clocks make it.
 */
export function listDatesSpan(
  dates: ListWindow | ListDateRange | MomentRange,
  now: number,
  timeZone: string,
): ListDatesSpan {
  if (typeof dates === "string") {
    return { from: dates === "any" ? null : now - WINDOW_MS[dates], before: null };
  }
  if ("before" in dates) {
    return dates;
  }
  return { from: midnight(dates.from, 0, timeZone), before: midnight(dates.to, 1, timeZone) };
}

/** The start of the day `after` days past `day`. */
function midnight(day: string, after: number, timeZone: string): number {
  const date = new Date(Date.parse(day) + after * DAY);
  return zonedTime(
    {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: 0,
      minute: 0,
    },
    timeZone,
  );
}
