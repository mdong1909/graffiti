import type { ChartColor } from "../core/paint.ts";
import type { TimeRange } from "../core/time.tsx";
import type { ChartPoint } from "../internal/curve.ts";

/**
 * What the line counts: the share of an error budget left, falling toward the window's end, or
 * the share of a limit used, climbing toward its reset.
 */
export type BudgetMode = "remaining" | "used";

/** The share left or used at a moment, 0 to 1. */
export interface BudgetSample {
  readonly at: number;
  readonly value: number;
}

/** How fast the budget is going at a moment, over the last hour and the last six: 1 spends it exactly by the window's end. */
export interface BudgetBurnSample {
  readonly at: number;
  readonly hour: number;
  readonly sixHours: number;
}

/** A stretch that spent budget: an incident, a bad deploy. */
export interface BudgetBand {
  readonly id: string;
  readonly from: number;
  readonly to: number;
  readonly title: string;
  readonly color: ChartColor;
}

/** Where the forecast ends: when it spends the whole budget, or at the window's end. */
export interface BudgetForecast {
  readonly at: number;
  readonly value: number;
  readonly runsOut: boolean;
}

/** The share that would be left or used at `at` if the budget went at an even pace. */
export function budgetPace(mode: BudgetMode, window: TimeRange, at: number): number {
  const share = (at - window.from) / (window.to - window.from);
  return mode === "remaining" ? 1 - share : share;
}

/** Whether `value` at `at` is worse than the even pace. */
export function behindPace(
  mode: BudgetMode,
  window: TimeRange,
  at: number,
  value: number,
): boolean {
  const pace = budgetPace(mode, window, at);
  return mode === "remaining" ? value < pace : value > pace;
}

/**
 * Where the line goes from `value` at `now`, moving `slope` per millisecond: the moment it spends
 * the whole budget, if that's before the window ends, or where it stands at the end.
 */
export function budgetForecast(
  mode: BudgetMode,
  window: TimeRange,
  now: number,
  value: number,
  slope: number,
): BudgetForecast {
  const target = mode === "remaining" ? 0 : 1;
  const at = slope === 0 ? Infinity : now + (target - value) / slope;
  if (at > now && at < window.to) {
    return { at, value: target, runsOut: true };
  }
  return { at: window.to, value: value + slope * (window.to - now), runsOut: false };
}

/** The sample nearest `at`, from samples in time order. */
export function sampleAt<T extends { readonly at: number }>(
  samples: ReadonlyArray<T>,
  at: number,
): T | undefined {
  let low = 0;
  let high = samples.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((samples[middle]?.at ?? 0) < at) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  const after = samples[low];
  const before = samples[low - 1];
  return before && after && at - before.at < after.at - at ? before : after;
}

/** How much of the budget a band spent: the line's change across it. */
export function bandUse(samples: ReadonlyArray<BudgetSample>, band: BudgetBand): number {
  return Math.abs(
    (sampleAt(samples, band.to)?.value ?? 0) - (sampleAt(samples, band.from)?.value ?? 0),
  );
}

/** How fast the burn strip draws past this, so a spike doesn't flatten the rest. */
export const BURN_CAP = 40;

/** Where a burn rate sits on the strip, 0 to 1: a square root, capped, so 1× and 14.4× both read. */
export function burnLevel(burn: number): number {
  return Math.sqrt(Math.min(Math.max(0, burn), BURN_CAP) / BURN_CAP);
}

/**
 * The stretches of a line above `threshold`, each starting and ending where it crosses, for
 * filling between the line and the threshold.
 */
export function runsAbove(
  points: ReadonlyArray<ChartPoint>,
  threshold: number,
): Array<Array<ChartPoint>> {
  const runs: Array<Array<ChartPoint>> = [];
  let run: Array<ChartPoint> | null = null;
  points.forEach(([x, y], index) => {
    const previous = points[index - 1];
    const crossing = (): ChartPoint => {
      const [px, py] = previous ?? [x, y];
      const share = py === y ? 0 : (threshold - py) / (y - py);
      return [px + (x - px) * share, threshold];
    };
    if (y > threshold) {
      if (!run) {
        run = previous ? [crossing()] : [];
        runs.push(run);
      }
      run.push([x, y]);
    } else if (run) {
      run.push(crossing());
      run = null;
    }
  });
  return runs;
}
