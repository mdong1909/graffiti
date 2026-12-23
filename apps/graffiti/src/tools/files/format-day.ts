import { formatDate } from "@graffiti/shared/utils/format-date.ts";

/** A day has no time zone, so it reads the same wherever it's opened. */
export const formatDay = (day: string) =>
  formatDate(new Date(day), { dateStyle: "medium", timeZone: "UTC" });
