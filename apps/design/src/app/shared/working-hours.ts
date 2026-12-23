import { RANGE_DASH, hourLabel, timeRangeLabel } from "@graffiti/shared/time/time.ts";
import type { RegionFormats } from "@graffiti/shared/time/time.ts";
import { z } from "zod";

import { WORKING_HOURS } from "./timezone.ts";

/**
 * Someone's working days and hours, in their own time zone, as they set them on their profile.
 * Approved by the user: set once, saved on your account, and used by everyone comparing days
 * with you; anyone who hasn't set theirs is assumed to work weekdays 9 to 5.
 */

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** Hours are picked in half hours. */
export const WORKING_HOURS_STEP = 30;

const minuteOfDay = z
  .number()
  .int()
  .min(0)
  .max(24 * 60)
  .multipleOf(WORKING_HOURS_STEP);

/** What's stored and what `viewer.setWorkingHours` takes: days in week order, start before end. */
export const workingHoursSchema = z
  .object({
    days: z
      .array(z.enum(WEEKDAYS))
      .min(1)
      .max(7)
      .transform((days) => WEEKDAYS.filter((day) => days.includes(day))),
    /** Minutes after midnight on their clock. */
    start: minuteOfDay,
    end: minuteOfDay,
  })
  .refine((hours) => hours.end > hours.start, "Working hours end after they start.");

export type WorkingHours = z.infer<typeof workingHoursSchema>;

/** Someone's hours as a profile shows them: theirs, or the assumed 9 to 5 when they set none. */
export type PersonWorkingHours = WorkingHours & { assumed: boolean };

/** What Graffiti assumes for anyone who hasn't set their hours. */
export const ASSUMED_WORKING_HOURS: WorkingHours = {
  days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  start: WORKING_HOURS.WORK_START,
  end: WORKING_HOURS.WORK_END,
};

/** Someone's stored hours, or the assumed ones. */
export function personWorkingHours(stored: WorkingHours | undefined): PersonWorkingHours {
  return stored ? { ...stored, assumed: false } : { ...ASSUMED_WORKING_HOURS, assumed: true };
}

/** Whether a wall clock (`wallClock` in `timezone.ts`) falls in someone's working hours. */
export function isWorkingAt(
  hours: WorkingHours,
  clock: { weekday: string; minutes: number },
): boolean {
  return (
    (hours.days as ReadonlyArray<string>).includes(clock.weekday) &&
    clock.minutes >= hours.start &&
    clock.minutes < hours.end
  );
}

/** "9 AM", "8:30 AM", "12 AM", or "09:00" on a 24-hour clock, for a minute of the day. */
export function formatMinuteOfDay(minutes: number, region: RegionFormats): string {
  // A time of day on anyone's clock, not a moment: in UTC so it stays that time.
  return hourLabel(minuteInstant(minutes), { timeZone: "UTC", region });
}

/** A minute of the day as an instant on a fixed day in UTC, for formatting it as a time. */
function minuteInstant(minutes: number): number {
  return Date.UTC(2026, 0, 5, 0, minutes);
}

/** "Mon–Fri", "Mon–Sat", "every day", or the days listed when they aren't a run. */
export function formatWorkingDays(days: ReadonlyArray<Weekday>): string {
  if (days.length === 7) {
    return "every day";
  }
  const first = WEEKDAYS.indexOf(days[0] ?? "Mon");
  const run = days.every((day, index) => WEEKDAYS.indexOf(day) === first + index);
  return run && days.length > 2 ? `${days[0]}${RANGE_DASH}${days.at(-1)}` : days.join(", ");
}

/** Whether hours cover the whole of each day they're on, midnight to midnight. */
export function isAllDay(hours: WorkingHours): boolean {
  return hours.start === 0 && hours.end === 24 * 60;
}

/**
 * "9 AM–5 PM, Mon–Fri", or "all day, Mon–Fri" for whole days, never "12–12 AM". It's lowercase
 * so it reads inside a sentence ("You work all day, every day").
 */
export function formatWorkingHours(hours: WorkingHours, region: RegionFormats): string {
  // Minutes of anyone's day, written in UTC so they stay those times.
  const time = isAllDay(hours)
    ? "all day"
    : timeRangeLabel(minuteInstant(hours.start), minuteInstant(hours.end), {
        timeZone: "UTC",
        region,
      });
  return `${time}, ${formatWorkingDays(hours.days)}`;
}
