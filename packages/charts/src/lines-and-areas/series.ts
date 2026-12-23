/** A series' band at each point: its bottom and its top, stacked on the ones before it or from zero. */
export type SeriesBand = ReadonlyArray<readonly [bottom: number, top: number]>;

/** Stacks series in order, each on the ones before it, or overlays them all from zero. */
export function seriesBands(
  series: ReadonlyArray<{ readonly id: string; readonly values: ReadonlyArray<number> }>,
  stacked: boolean,
): Map<string, SeriesBand> {
  const bands = new Map<string, SeriesBand>();
  const floor: Array<number> = [];
  for (const each of series) {
    bands.set(
      each.id,
      each.values.map((value, index) => {
        const bottom = stacked ? (floor[index] ?? 0) : 0;
        floor[index] = bottom + value;
        return [bottom, bottom + value] as const;
      }),
    );
  }
  return bands;
}

/** The highest top among the bands' points from `first` to `last`, so the y axis fits what's in view. */
export function bandsMax(bands: Iterable<SeriesBand>, first: number, last: number): number {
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

/** A point of a series, for the summary: its value, where it is, and which series (null for a total). */
export interface SeriesPoint {
  readonly value: number;
  readonly index: number;
  readonly label: string | null;
}

/** The highest and lowest points of a stack's total, or of any one series when they overlap. */
export function seriesExtremes(
  series: ReadonlyArray<{ readonly label: string; readonly values: ReadonlyArray<number> }>,
  stacked: boolean,
): { high: SeriesPoint; low: SeriesPoint } | null {
  const lines: ReadonlyArray<{ label: string | null; values: ReadonlyArray<number> }> = stacked
    ? [
        {
          label: null,
          values: (series[0]?.values ?? []).map((_, index) =>
            series.reduce((sum, each) => sum + (each.values[index] ?? 0), 0),
          ),
        },
      ]
    : series;
  let high: SeriesPoint | null = null;
  let low: SeriesPoint | null = null;
  for (const line of lines) {
    for (let index = 0; index < line.values.length; index += 1) {
      const value = line.values[index] ?? 0;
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

/** A series as CSV, a row a point: its time in ISO 8601 and its value. */
export function seriesCsv(values: ReadonlyArray<number>, start: number, step: number): string {
  return [
    "time,value",
    ...values.map(
      (value, index) => `${new Date(start + index * step).toISOString()},${Math.round(value)}`,
    ),
  ].join("\n");
}
