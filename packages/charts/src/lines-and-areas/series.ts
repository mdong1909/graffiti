import type { PathStretch } from "../core/scene.ts";
import type { StackBand } from "../internal/stack.ts";

/** The highest top among the bands' points from `first` to `last`, so the y axis fits what's in view. */
export function bandsMax(bands: Iterable<StackBand>, first: number, last: number): number {
  let max = 0;
  for (const band of bands) {
    for (let index = Math.max(0, first); index <= Math.min(band.length - 1, last); index += 1) {
      max = Math.max(max, band[index]?.[1] ?? 0);
    }
  }
  return max;
}

/** The point nearest a moment, kept inside the series. */
export function pointAt(at: number, start: number, step: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.round((at - start) / step)));
}

/** The stretches of a series with a value at every point, each from its first point to its last. */
export function measuredRuns(values: ReadonlyArray<number | null>): ReadonlyArray<PathStretch> {
  const runs: Array<[number, number]> = [];
  values.forEach((value, index) => {
    const run = runs.at(-1);
    if (value === null) {
      return;
    }
    if (run?.[1] === index - 1) {
      run[1] = index;
    } else {
      runs.push([index, index]);
    }
  });
  return runs;
}

/** A point of a series, for the summary: its value, where it is, and which series (null for a total). */
export interface SeriesPoint {
  readonly value: number;
  readonly index: number;
  readonly label: string | null;
}

/** The highest and lowest points of a stack's total, or of any one series when they overlap. */
export function seriesExtremes(
  series: ReadonlyArray<{ readonly label: string; readonly values: ReadonlyArray<number | null> }>,
  stacked: boolean,
): { high: SeriesPoint; low: SeriesPoint } | null {
  const lines: ReadonlyArray<{ label: string | null; values: ReadonlyArray<number | null> }> =
    stacked
      ? [
          {
            label: null,
            values: (series[0]?.values ?? []).map((_, index) =>
              series.some((each) => typeof each.values[index] === "number")
                ? series.reduce((sum, each) => sum + (each.values[index] ?? 0), 0)
                : null,
            ),
          },
        ]
      : series;
  let high: SeriesPoint | null = null;
  let low: SeriesPoint | null = null;
  for (const line of lines) {
    for (let index = 0; index < line.values.length; index += 1) {
      const value = line.values[index] ?? null;
      if (value === null) {
        continue;
      }
      if (!high || value > high.value) {
        high = { value, index, label: line.label };
      }
      if (!low || value < low.value) {
        low = { value, index, label: line.label };
      }
    }
  }
  return high && low ? { high, low } : null;
}

/** A series as CSV, a row a point: its time in ISO 8601 and its value, empty for one with none. */
export function seriesCsv(
  values: ReadonlyArray<number | null>,
  start: number,
  step: number,
): string {
  return [
    "time,value",
    ...values.map(
      (value, index) =>
        `${new Date(start + index * step).toISOString()},${value === null ? "" : Math.round(value)}`,
    ),
  ].join("\n");
}
