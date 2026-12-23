import { zonedTime } from "./schedules/schedule.ts";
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

/** `range` as days, or null when an end isn't a date or they're the wrong way around. */
export function listDateRange(from: string, to: string): ListDateRange | null {
  return calendarDayAt(from, "UTC") !== null && calendarDayAt(to, "UTC") !== null && from <= to
    ? { from, to }
    : null;
}

/** A list's dates as its address writes them: `7d`, or `2026-12-01..2026-12-18`. */
export function listDatesText(dates: ListWindow | ListDateRange): string {
  return typeof dates === "string" ? dates : `${dates.from}..${dates.to}`;
}

/** The dates an address asks for: one of `presets` or a range; null for anything else. */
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
  dates: ListWindow | ListDateRange,
  now: number,
  timeZone: string,
): ListDatesSpan {
  if (typeof dates === "string") {
    return { from: dates === "any" ? null : now - WINDOW_MS[dates], before: null };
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
