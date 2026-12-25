import { valueExtent } from "../internal/scale.ts";

/** A group that started together, like everyone who signed up in one week, and how it held up. */
export interface Cohort {
  readonly id: string;
  /** When it started, as its row's name: the first day of its week. */
  readonly start: number;
  /** How many it started with. */
  readonly size: number;
  /**
   * The metric in each period since it started, from period 0: how many were still active, or any
   * count. Only the periods that have passed; the rest are its future.
   */
  readonly values: ReadonlyArray<number>;
}

/** What a cell shows: its share of the cohort's size, or the count itself. */
export type CohortShow = "percent" | "count";

/** What shading compares a cell with: the rest of its row, or the whole table. */
export type CohortShading = "row" | "table";

/** A cell's value: a share of its cohort from 0 to 1, or its count; null for a period still to come. */
export function cohortValue(cohort: Cohort, period: number, show: CohortShow): number | null {
  const value = cohort.values[period];
  if (value === undefined) {
    return null;
  }
  return show === "percent" ? (cohort.size > 0 ? value / cohort.size : 0) : value;
}

/**
 * Each period's average over the cohorts that have reached it: the share of everyone in them,
 * weighted by size, or the mean count. Null for a period no cohort has reached.
 */
export function cohortAverages(
  cohorts: ReadonlyArray<Cohort>,
  periods: number,
  show: CohortShow,
): Array<number | null> {
  return Array.from({ length: periods }, (_, period) => {
    let total = 0;
    let size = 0;
    let reached = 0;
    for (const cohort of cohorts) {
      const value = cohort.values[period];
      if (value !== undefined) {
        total += value;
        size += cohort.size;
        reached += 1;
      }
    }
    if (reached === 0) {
      return null;
    }
    return show === "percent" ? (size > 0 ? total / size : 0) : total / reached;
  });
}

/** The values that are there, without the periods still to come. */
function present(values: ReadonlyArray<number | null>): Array<number> {
  return values.filter((value): value is number => value !== null);
}

/** The largest after period 0 in some rows, or period 0's when nothing has come after it yet. */
function largest(group: ReadonlyArray<ReadonlyArray<number | null>>): number {
  const later = present(group.flatMap((row) => row.slice(1)));
  return Math.max(0, valueExtent(later.length > 0 ? later : present(group.flat()))[1]);
}

/**
 * How strongly each cell shades, from 0 to 1: its value against the largest in its row, or in
 * the whole table. Period 0 is left out of the largest, since it's every cohort's starting point
 * (100% when retention is shown) and would wash out the periods after it; it shades fully. A
 * cohort that has only period 0 compares with itself.
 */
export function cohortShades(
  rows: ReadonlyArray<ReadonlyArray<number | null>>,
  shading: CohortShading,
): Array<Array<number | null>> {
  const table = largest(rows);
  return rows.map((row) => {
    const top = shading === "row" ? largest([row]) : table;
    return row.map((value) =>
      value === null ? null : top > 0 ? Math.min(1, Math.max(0, value / top)) : 0,
    );
  });
}

/** The longest any cohort has run, in periods: the table's width. */
export function cohortPeriods(cohorts: ReadonlyArray<Cohort>): number {
  return Math.max(0, valueExtent(cohorts, (cohort) => cohort.values.length)[1]);
}
