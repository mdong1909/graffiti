/**
 * How long someone has been at Cloudflare, from People's `hireDate`, for the tenure mark on
 * their profile. Plain functions for browser and worker.
 *
 * The rule is no mark rather than a wrong one. A date that's missing, unreadable, not a real
 * day, in the future, or before Cloudflare existed gives `null`. People's own placeholders
 * (`0000-00-00`, 1900 and 1970 dates) fall under that too.
 *
 * What it can't catch: for someone who left and came back, People's `hireDate` is their latest
 * start, not their first, so the count is the years since they returned. Nothing in the date
 * says so, which is why an admin can correct it (`tenureStartOf`). Don't call anyone new or
 * short-tenured from it.
 */

/** Before any real start date: Cloudflare was founded in 2009. */
const EARLIEST = "2009-01-01";

/** `YYYY-MM-DD`, alone or leading a timestamp (`2019-04-01T00:00:00Z`, `2019-04-01 00:00`). */
const DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * People's `hireDate` as a calendar day, `YYYY-MM-DD`, or `null` when it isn't one: blank,
 * another shape, or a day no calendar has (`2023-02-30`). A timestamp's own date is used as
 * written, never moved by its offset, since People means the day.
 */
export function parseHireDate(value: string | null | undefined): string | null {
  const match = DATE.exec(value?.trim() ?? "");
  if (!match) {
    return null;
  }
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
    ? `${year}-${month}-${day}`
    : null;
}

export interface Tenure {
  /** Whole years since their first day: 0 in their first year. */
  years: number;
  /** Whether `today` is their work anniversary, one year or more in. */
  anniversary: boolean;
}

/**
 * Whole years from `hireDate` to `today` (`YYYY-MM-DD`, the day where it's read), or `null` for
 * no mark: an unusable date, one after `today`, or one before Cloudflare. Someone who started
 * on 29 February has their anniversary on 28 February in other years.
 */
export function tenureOf(hireDate: string | null | undefined, today: string): Tenure | null {
  const start = parseHireDate(hireDate);
  const now = parseHireDate(today);
  if (!start || !now || start < EARLIEST || start > now) {
    return null;
  }
  const startYear = Number(start.slice(0, 4));
  const nowYear = Number(now.slice(0, 4));
  const thisYears = anniversaryIn(start, nowYear);
  const years = nowYear - startYear - (now < thisYears ? 1 : 0);
  return { years, anniversary: years > 0 && now === thisYears };
}

/** The day `start` comes round in `year`: the same month and day, or 28 February for the 29th. */
function anniversaryIn(start: string, year: number): string {
  const monthDay = start.slice(5);
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  return `${year}-${monthDay === "02-29" && !leap ? "02-28" : monthDay}`;
}

/** Where the start date tenure counts from came from. */
export type TenureStartSource = "people" | "admin";

export interface TenureStart {
  /** `YYYY-MM-DD`. */
  date: string;
  /** People's `hireDate`, or an admin's correction of it. */
  source: TenureStartSource;
}

/**
 * Whether `date` may be stored as an admin's correction: exactly `YYYY-MM-DD`, a real day, from
 * 2009 to `today`. Anything `tenureOf` would refuse is refused here, so a correction never
 * stores what would read as no mark.
 */
export function isTenureStart(date: string, today: string): boolean {
  return parseHireDate(date) === date && tenureOf(date, today) !== null;
}

/**
 * The day someone's continuous service began, and where it came from: an admin's correction
 * when there's one that reads as a start date, otherwise People's `hireDate`. `null` when
 * neither does, so there's no mark.
 *
 * A correction wins even when People's date is later than it. People moves `hireDate` to each
 * latest start, so a rehire after the correction looks exactly like the rehire it corrected: a
 * later date can't tell a new break in service from the one an admin already judged. When
 * service really did start over, an admin clears the correction.
 */
export function tenureStartOf(
  corrected: string | null | undefined,
  hireDate: string | null | undefined,
  today: string,
): TenureStart | null {
  if (corrected && isTenureStart(corrected, today)) {
    return { date: corrected, source: "admin" };
  }
  const people = parseHireDate(hireDate);
  return people && tenureOf(people, today) ? { date: people, source: "people" } : null;
}

/** What the mark wears beside the count: a sprout from one year, a star from five, a crown from ten. */
export type TenureMotif = "sprout" | "star" | "crown";

/** The motif for `years`, from the last milestone reached; `null` in someone's first year. */
export function tenureMotif(years: number): TenureMotif | null {
  return years >= 10 ? "crown" : years >= 5 ? "star" : years >= 1 ? "sprout" : null;
}

/** What the mark says on hover: "5 years at Cloudflare" (`company`), with "today" on the anniversary. */
export function tenureLabel({ years, anniversary }: Tenure, company: string): string {
  return `${years} ${years === 1 ? "year" : "years"} at ${company}${anniversary ? " today" : ""}`;
}
