// Made-up cohorts for the cohort table demo: twelve weeks of sign-ups to a made-up notebooks
// product, with retention that improved after an onboarding change in week 7, and nine months of
// teams on a made-up paid plan, counted by the seats they pay for. Seeded, so every load agrees.
import type { Cohort } from "@graffiti/charts/cohort-table/CohortTable.tsx";

import { NOW, random } from "./percentileBandsData.ts";

const DAY = 86_400_000;
/** Noon on Monday, December 14, 2026, in the start of the demos' current week. */
const THIS_WEEK = Date.UTC(2026, 11, 14, 12);

/** Twelve weekly cohorts, oldest first, each followed for the weeks since it signed up. */
export function signupCohorts(): ReadonlyArray<Cohort> {
  const rand = random(612);
  return Array.from({ length: 12 }, (_, index) => {
    const start = THIS_WEEK - (11 - index) * 7 * DAY;
    const size = Math.round(900 + rand() * 700 + index * 40);
    // The onboarding change lifted how many stay from the sixth cohort on.
    const floor = index >= 6 ? 0.34 : 0.24;
    const weeks = 12 - index;
    const values = Array.from({ length: weeks }, (_, week) => {
      if (week === 0) {
        return size;
      }
      const kept = floor + (1 - floor) * Math.exp(-week / 1.5);
      return Math.round(size * kept * (0.94 + rand() * 0.12));
    });
    return { id: `w${index}`, start, size, values };
  });
}

/** Noon on the first of the month `back` months before the demos' now. */
function monthStart(back: number): number {
  const date = new Date(NOW);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - back, 1, 12);
}

/** Nine monthly cohorts of paying teams, oldest first, by the seats they pay for each month. */
export function seatCohorts(): ReadonlyArray<Cohort> {
  const rand = random(31);
  return Array.from({ length: 9 }, (_, index) => {
    const teams = Math.round(40 + rand() * 50);
    const seats = teams * 6;
    const months = 9 - index;
    const values = Array.from({ length: months }, (_, at) =>
      // Teams that stay add seats, so later months can pass the first.
      Math.round(seats * (1 - 0.06 * at + 0.09 * at * (0.8 + rand() * 0.4))),
    );
    return { id: `m${index}`, start: monthStart(8 - index), size: seats, values };
  });
}
