/** A share of the counts and the value under which it falls: p50, p90, p99. */
export interface HistogramPercentile {
  readonly label: string;
  readonly share: number;
}

export const HISTOGRAM_PERCENTILES = [
  { label: "p50", share: 0.5 },
  { label: "p90", share: 0.9 },
  { label: "p99", share: 0.99 },
] as const satisfies ReadonlyArray<HistogramPercentile>;

/** Each bucket's count across the series given. */
export function bucketTotals(
  series: ReadonlyArray<{ readonly counts: ReadonlyArray<number> }>,
  buckets: number,
): Array<number> {
  return Array.from({ length: buckets }, (_, index) =>
    series.reduce((sum, each) => sum + (each.counts[index] ?? 0), 0),
  );
}

/**
 * The value under which `share` of the counts fall, read between bucket edges on a log scale, or
 * evenly in a bucket starting at zero, which has no logarithm.
 */
export function percentileOf(
  edges: ReadonlyArray<number>,
  totals: ReadonlyArray<number>,
  share: number,
): number {
  const sum = totals.reduce((a, b) => a + b, 0);
  let seen = 0;
  for (let index = 0; index < totals.length; index += 1) {
    const count = totals[index] ?? 0;
    if (seen + count >= share * sum && count > 0) {
      const into = (share * sum - seen) / count;
      const from = edges[index] ?? 1;
      const to = edges[index + 1] ?? 1;
      if (from <= 0) {
        return from + into * (to - from);
      }
      return Math.exp(Math.log(from) + into * (Math.log(to) - Math.log(from)));
    }
    seen += count;
  }
  return edges.at(-1) ?? 0;
}

/** Another stretch's counts scaled to the same total, so the outline compares shapes, not sizes. */
export function scaledCounts(counts: ReadonlyArray<number>, total: number): Array<number> {
  const own = counts.reduce((a, b) => a + b, 0);
  return counts.map((count) => (own > 0 ? (count / own) * total : 0));
}

/** The bucket with the most counts, where the keys start. */
export function busiestBucket(totals: ReadonlyArray<number>): number {
  return totals.reduce((best, count, index) => (count > (totals[best] ?? 0) ? index : best), 0);
}

/** The buckets selected: where the selection started, and where it reaches now, either side. */
export interface BucketRange {
  readonly anchor: number;
  readonly end: number;
}

/** A selection's first and last bucket, in order. */
export function bucketRangeEnds(range: BucketRange): readonly [number, number] {
  return [Math.min(range.anchor, range.end), Math.max(range.anchor, range.end)];
}

/** The buckets an extent from `from` to `to` touches, given their edges in the same space. */
export function bucketsBetween(
  edges: ReadonlyArray<number>,
  from: number,
  to: number,
): BucketRange | null {
  let first = -1;
  let last = -1;
  for (let index = 0; index + 1 < edges.length; index += 1) {
    if ((edges[index + 1] ?? 0) > from && (edges[index] ?? 0) < to) {
      first = first === -1 ? index : first;
      last = index;
    }
  }
  return first === -1 ? null : { anchor: first, end: last };
}
