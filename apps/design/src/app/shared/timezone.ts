import { parseWorkdayTimeZone, zoneForCity } from "@graffiti/shared/people/timeZone.ts";
import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { WORKING_HOURS } from "@graffiti/shared/people/timeZone.ts";
import {
  timeOfDayLabel,
  timeZoneId,
  wallClock,
  zoneOffsetMinutes,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";

export { WORKING_HOURS, differenceFromViewer } from "@graffiti/shared/people/timeZone.ts";
import { codeForCountry, parseLocation } from "@graffiti/shared/people/location.ts";

/**
 * Someone's time zone as Graffiti names it beside their Workday `location`: Workday's zone
 * (`parseWorkdayTimeZone` from `@graffiti/shared/people/timeZone.ts`), named for their office's city when
 * Workday names it for another country at the same offset (see `officeZoneName`).
 */
export function personTimeZone(
  value: string | null | undefined,
  location: string | null | undefined,
  now = Date.now(),
): TimeZone | null {
  const zone = parseWorkdayTimeZone(value, now);
  if (!zone || !location) {
    return zone;
  }
  const name = officeZoneName(zone, location, now);
  return name ? { ...zone, name } : zone;
}

/**
 * "Lisbon Time" for someone in the Lisbon office whose zone Workday names "United Kingdom Time":
 * the clock is right, since the two share an offset, but the country contradicts the location
 * beside it. Only when the zone is named for a country other than the office's and the office's
 * city keeps the same time right now; a real mismatch (a New York office on Pacific Time) stays,
 * since the zone is what sets their working hours.
 */
function officeZoneName(zone: TimeZone, location: string, now: number): string | null {
  const zoneCountry = codeForCountry(zone.name.replace(/ Time$/, ""));
  const office = parseLocation(location);
  const city = office.detail?.endsWith(" office")
    ? office.detail.slice(0, -" office".length)
    : null;
  if (
    !zoneCountry ||
    !zone.iana ||
    !city ||
    !office.countryCode ||
    zoneCountry === office.countryCode
  ) {
    return null;
  }
  const cityZone = zoneForCity(city);
  return cityZone && zoneOffsetMinutes(cityZone, now) === zoneOffsetMinutes(zone.iana, now)
    ? `${city} Time`
    : null;
}

/** The distinct time zones among `people`, west to east, with who is in each. */
export function summarizeTimeZones<Person extends { timeZone?: TimeZone | null }>(
  people: Array<Person>,
): Array<TimeZone & { count: number; people: Array<Person> }> {
  const byName = new Map<string, TimeZone & { count: number; people: Array<Person> }>();
  for (const person of people) {
    const { timeZone } = person;
    if (!timeZone) {
      continue;
    }
    const existing = byName.get(timeZone.name);
    if (existing) {
      existing.count++;
      existing.people.push(person);
    } else {
      byName.set(timeZone.name, { ...timeZone, count: 1, people: [person] });
    }
  }
  return [...byName.values()].sort(
    (a, b) => a.offsetMinutes - b.offsetMinutes || a.name.localeCompare(b.name),
  );
}

/**
 * Whether it's a weekday between 9 and 5 in `iana` at `when`: whether someone there is in
 * working hours. False for a missing or unknown zone.
 */
export function isInWorkingHours(iana: string | null | undefined, when: number): boolean {
  if (!iana) {
    return false;
  }
  try {
    const { minutes, weekday } = wallClock(when, iana);
    return (
      weekday !== "Sat" &&
      weekday !== "Sun" &&
      minutes >= WORKING_HOURS.WORK_START &&
      minutes < WORKING_HOURS.WORK_END
    );
  } catch {
    return false;
  }
}

/** The instant when it's `time` on `date` in `iana`, from an input's "2026-12-11" and "09:00". */
export function instantFor(date: string, time: string, iana: string): number | null {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  if (!year || !month || !day || hour === undefined || minute === undefined) {
    return null;
  }
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  // The offset depends on the instant, so correct once for daylight saving at the guess.
  const guess = wall - zoneOffsetMinutes(iana, wall) * 60_000;
  return wall - zoneOffsetMinutes(iana, guess) * 60_000;
}

/** The date at `now` in `iana`, `YYYY-MM-DD`; UTC's when the zone is unknown or won't resolve. */
export function todayIn(iana: string | null, now: number): string {
  try {
    return wallClock(now, iana ?? "UTC").date;
  } catch {
    return wallClock(now, "UTC").date;
  }
}

/**
 * `when` as a time of day in `iana`, written the reader's way (`clock.region`): "3:42 PM", or
 * "15:42" on a 24-hour clock. `null` for a zone the runtime can't resolve.
 */
export function formatTime(iana: string, when: number, clock: Clock): string | null {
  return timeZoneId(iana) !== null ? timeOfDayLabel(when, { ...clock, timeZone: iana }) : null;
}
