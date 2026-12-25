import { bucketRangeEnds } from "../histogram.ts";
import type { BucketRange } from "../histogram.ts";

/**
 * The row each label goes in, the first where it's at least `gap` pixels from every label already
 * there, so labels at nearby pixels stack instead of overlapping.
 */
export function histogramLabelRows(positions: ReadonlyArray<number>, gap: number): Array<number> {
  const placed: Array<{ at: number; row: number }> = [];
  return positions.map((at) => {
    let row = 0;
    while (placed.some((each) => each.row === row && Math.abs(each.at - at) < gap)) {
      row += 1;
    }
    placed.push({ at, row });
    return row;
  });
}

/** The counts in a selection's buckets, added up. */
export function histogramCountIn(totals: ReadonlyArray<number>, range: BucketRange): number {
  const [first, last] = bucketRangeEnds(range);
  return totals.slice(first, last + 1).reduce((a, b) => a + b, 0);
}
