import { dayNumber } from "@graffiti/shared/time/time.ts";

export const FILE_STATUSES = {
  ongoing: { label: "Ongoing", tone: "positive" },
  ended: { label: "Ended", tone: "neutral" },
} as const;

export type FileStatus = keyof typeof FILE_STATUSES;

/**
 * Null for a plain upload. A file is a contract once it was signed here or has dates: ongoing through its last day,
 * and with no last day until someone marks it ended. Days are `YYYY-MM-DD`.
 */
export const getFileStatus = (
  {
    signedAt,
    startsOn,
    endsOn,
    endedAt,
  }: {
    signedAt: Date | null;
    startsOn: string | null;
    endsOn: string | null;
    endedAt: Date | null;
  },
  today: string,
): FileStatus | null => {
  if (endedAt !== null || (endsOn !== null && endsOn < today)) {
    return "ended";
  }

  return signedAt === null && startsOn === null && endsOn === null ? null : "ongoing";
};

/** The day it is at `at` in a time zone, as `YYYY-MM-DD`. */
export const getDay = (at: Date, timeZone: string) =>
  new Date(dayNumber(at.getTime(), timeZone) * DAY_MS).toISOString().slice(0, 10);

const DAY_MS = 24 * 60 * 60 * 1000;
