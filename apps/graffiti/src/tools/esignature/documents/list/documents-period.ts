import type { DocumentsPeriod } from "./documents-search-params";

/** How far back the list can go, in the words every list uses. */
export const PERIOD_WINDOWS = ["7d", "2w", "30d", "any"] as const;

type PeriodWindow = (typeof PERIOD_WINDOWS)[number];

// The address and the query say 14 days where the shared list dates say 2 weeks; saved links keep working.
export const toPeriodWindow = (period: DocumentsPeriod | null): PeriodWindow => {
  if (period === null) {
    return "any";
  }

  return period === "14d" ? "2w" : period;
};

export const fromPeriodWindow = (window: PeriodWindow): DocumentsPeriod | null => {
  if (window === "any") {
    return null;
  }

  return window === "2w" ? "14d" : window;
};
