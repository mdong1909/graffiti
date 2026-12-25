import { formatDate } from "@graffiti/shared/utils/format-date.ts";

/** Days are `YYYY-MM-DD`, so they read the same wherever they're opened. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

export const addDays = (day: string, days: number) => toDay(new Date(Date.parse(day) + days * DAY));

/** "Jan 5", with the year only when it isn't this one or the next. */
export const formatShortDay = (day: string, today: string) =>
  formatDate(new Date(day), {
    month: "short",
    day: "numeric",
    year: daysBetween(today, day) > 366 || daysBetween(day, today) > 366 ? "numeric" : undefined,
    timeZone: "UTC",
  });

export const formatDays = (days: number) => (days === 1 ? "1 day" : `${days} days`);

export const formatAge = (day: string, today: string) => {
  const days = daysBetween(day, today);

  if (days <= 0) {
    return "Today";
  }

  return days === 1 ? "Yesterday" : `${days} days ago`;
};

/** "Lift 1, Lift 2 and Lift 3". */
export const joinNames = (names: ReadonlyArray<string>) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");

const DAY = 24 * 60 * 60 * 1000;

const toDay = (date: Date) => date.toISOString().slice(0, 10);
