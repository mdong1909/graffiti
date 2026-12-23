import { formatElapsed } from "../core/format.ts";
import { diffStep, heatStep } from "../core/paint.ts";

/** One column of a latency heatmap: when it starts, and how many requests fell in each bucket. */
export interface LatencyColumn {
  readonly at: number;
  readonly counts: ReadonlyArray<number>;
}

/** What a heatmap's colors mean: how many requests, or the change from an hour before. */
export type LatencyHeatmapColorBy = "count" | "change";

/** A cell's step on the scale it's drawn in, or `EMPTY_CELL` for a cell with nothing in it. */
export const EMPTY_CELL = 255;

/** Bucket edges in milliseconds, `perDecade` to each power of ten from `from` to `to`. */
export function logBuckets(from: number, to: number, perDecade: number): Array<number> {
  const first = Math.log10(from);
  const count = Math.round((Math.log10(to) - first) * perDecade);
  return Array.from({ length: count + 1 }, (_, index) =>
    Number((10 ** (first + index / perDecade)).toPrecision(6)),
  );
}

/** The most requests in any one cell. */
export function heatmapPeak(columns: ReadonlyArray<LatencyColumn>): number {
  let peak = 0;
  for (const column of columns) {
    for (const count of column.counts) {
      peak = Math.max(peak, count);
    }
  }
  return peak;
}

/** How strong a count draws, 0 to 1: logarithmic, so a handful of slow requests still shows. */
export function heatAmount(count: number, peak: number): number {
  return count <= 0 || peak <= 0 ? 0 : Math.log1p(count) / Math.log1p(peak);
}

/**
 * The change in a cell from the same bucket `back` columns before, -1 to 1, or undefined when
 * there's no column that far back. Small counts are damped, so 1 request becoming 3 isn't +200%.
 */
export function cellChange(
  columns: ReadonlyArray<LatencyColumn>,
  column: number,
  bucket: number,
  back: number,
): number | undefined {
  const before = columns[column - back]?.counts[bucket];
  if (before === undefined) {
    return undefined;
  }
  const now = columns[column]?.counts[bucket] ?? 0;
  return (now - before) / Math.max(now, before, 8);
}

/**
 * Every cell's step on its scale, column by column, `buckets` to a column: a heat step for counts,
 * a diff step for change, and `EMPTY_CELL` where there's nothing to draw.
 */
export function cellSteps(
  columns: ReadonlyArray<LatencyColumn>,
  buckets: number,
  colorBy: LatencyHeatmapColorBy,
  back: number,
): Uint8Array {
  const peak = heatmapPeak(columns);
  const steps = new Uint8Array(columns.length * buckets).fill(EMPTY_CELL);
  columns.forEach((column, index) => {
    for (let bucket = 0; bucket < buckets; bucket += 1) {
      const count = column.counts[bucket] ?? 0;
      if (colorBy === "count") {
        if (count > 0) {
          steps[index * buckets + bucket] = heatStep(heatAmount(count, peak));
        }
        continue;
      }
      const before = columns[index - back]?.counts[bucket] ?? 0;
      if (count > 0 || before > 0) {
        steps[index * buckets + bucket] = diffStep(cellChange(columns, index, bucket, back) ?? 0);
      }
    }
  });
  return steps;
}

/** A bucket's range: "40 ms to 56 ms". */
export function bucketRange(bounds: ReadonlyArray<number>, bucket: number): string {
  return `${formatElapsed(bounds[bucket] ?? 0)} to ${formatElapsed(bounds[bucket + 1] ?? 0)}`;
}

/** What a heatmap's summary reads: every request, and the fastest, slowest, and busiest buckets used. */
export interface HeatmapExtremes {
  readonly total: number;
  readonly fastest: number;
  readonly slowest: number;
  readonly busiest: number;
}

/** Adds up a heatmap's requests and finds the buckets its summary names. */
export function heatmapExtremes(
  columns: ReadonlyArray<LatencyColumn>,
  buckets: number,
): HeatmapExtremes {
  const perBucket = new Array<number>(buckets).fill(0);
  let total = 0;
  for (const column of columns) {
    for (let bucket = 0; bucket < buckets; bucket += 1) {
      const count = column.counts[bucket] ?? 0;
      perBucket[bucket] = (perBucket[bucket] ?? 0) + count;
      total += count;
    }
  }
  const used = perBucket.flatMap((count, bucket) => (count > 0 ? [bucket] : []));
  const busiest = perBucket.reduce(
    (best, count, bucket) => (count > (perBucket[best] ?? 0) ? bucket : best),
    0,
  );
  return { total, fastest: used[0] ?? 0, slowest: used.at(-1) ?? 0, busiest };
}
