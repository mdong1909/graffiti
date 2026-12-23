import { dayNumber } from "@graffiti/shared/time/time.ts";

export const CONTRACT_STATUSES = {
  ongoing: { label: "Ongoing", tone: "positive" },
  ended: { label: "Ended", tone: "neutral" },
} as const;

export type ContractStatus = keyof typeof CONTRACT_STATUSES;

/** Ongoing through its last day, and with no last day until someone marks it ended. Days are `YYYY-MM-DD`. */
export const getContractStatus = (
  { endsOn, endedAt }: { endsOn: string | null; endedAt: Date | null },
  today: string,
): ContractStatus =>
  endedAt !== null || (endsOn !== null && endsOn < today) ? "ended" : "ongoing";

/** The day it is at `at` in a time zone, as `YYYY-MM-DD`. */
export const getDay = (at: Date, timeZone: string) =>
  new Date(dayNumber(at.getTime(), timeZone) * DAY_MS).toISOString().slice(0, 10);

const DAY_MS = 24 * 60 * 60 * 1000;
