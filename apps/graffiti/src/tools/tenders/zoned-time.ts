import {
  dateText,
  SERVER_CLOCK,
  timeOfDayLabel,
  zoneOffsetMinutes,
} from "@graffiti/shared/time/time.ts";

/** "Fri, Jan 22, 2027 at 5:00 PM (Asia/Singapore)". Always with the zone, since a vendor may be in another. */
export const formatZonedTime = (closesAt: Date, timeZone: string) => {
  const clock = { ...SERVER_CLOCK, timeZone };
  const at = closesAt.getTime();

  return `${dateText(at, clock, { weekday: "short", year: true })} at ${timeOfDayLabel(at, clock)} (${timeZone})`;
};

/** "2027-01-22 09:00:05 UTC", to the second, for a record that has to be exact. */
export const formatUtcTime = (at: Date) => `${at.toISOString().slice(0, 19).replace("T", " ")} UTC`;

/** The moment a `datetime-local` input's value is in `timeZone`, whatever zone the browser is in. Null for no value, and for a time the clocks skip. */
export const readZonedTime = (value: string, timeZone: string) => {
  const asUtc = Date.parse(`${value}Z`);

  if (Number.isNaN(asUtc)) {
    return null;
  }

  // The offset depends on the moment, which depends on the offset. The second pass settles it near a clock change.
  const guess = asUtc - zoneOffsetMinutes(timeZone, asUtc) * MINUTE_MS;

  const at = asUtc - zoneOffsetMinutes(timeZone, guess) * MINUTE_MS;

  // A time the clocks skip reads back as another, and a tender's deadline can't be corrected afterwards.
  if (at + zoneOffsetMinutes(timeZone, at) * MINUTE_MS !== asUtc) {
    return null;
  }

  return new Date(at);
};

const MINUTE_MS = 60_000;
