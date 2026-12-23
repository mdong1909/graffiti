/**
 * The arithmetic every chart shares, kept apart from drawing so a new chart (a flame chart, a
 * trace's time axis) grows from the same pieces: where a value or a slot lands in pixels, which
 * values get a gridline, and which labels fit along an axis without touching.
 */

/** A pair of numbers, low to high: a span of values, or of pixels. */
export type ChartInterval = readonly [from: number, to: number];

/** Maps values in `domain` onto pixels in `range`, straight-line, so `domain[0]` lands on `range[0]`. */
export function linearScale(
  domain: ChartInterval,
  range: ChartInterval,
): (value: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0;
  return (value) => (span === 0 ? r0 : r0 + ((value - d0) / span) * (r1 - r0));
}

/** Slots laid side by side across a span of pixels, each with a bar centered in it. */
export interface ChartBands {
  /** How wide each slot is. */
  band: number;
  /** How wide the bar drawn in each slot is. */
  bar: number;
  /** Where slot `index` starts. */
  start: (index: number) => number;
  /** Where slot `index`'s middle is. */
  center: (index: number) => number;
  /** The slot under pixel `x`, kept inside the slots. */
  indexAt: (x: number) => number;
}

/**
 * `count` slots across `range`, each bar taking all but `gap` of its slot (a tenth by default)
 * and at most `maxBar` pixels, so a long window gets thin bars and a short one doesn't get fat ones.
 */
export function bandScale(
  count: number,
  range: ChartInterval,
  { gap = 0.1, maxBar = Number.POSITIVE_INFINITY }: { gap?: number; maxBar?: number } = {},
): ChartBands {
  const [r0, r1] = range;
  const band = count > 0 ? (r1 - r0) / count : 0;
  const bar = Math.min(maxBar, band * (1 - 2 * gap));
  return {
    band,
    bar,
    start: (index) => r0 + index * band,
    center: (index) => r0 + (index + 0.5) * band,
    indexAt: (x) => (band > 0 ? Math.min(count - 1, Math.max(0, Math.floor((x - r0) / band))) : 0),
  };
}

/**
 * Gridlines for counts from zero to `max`: `count` round values (0, 5, 10, 15, 20), whole numbers
 * only, the last at or above `max`. The step is the smallest that covers `max` in `count - 1`
 * steps, rounded up to a twentieth of its power of ten, so steps read 5, 15, 25, 150, never 7.
 */
export function niceTicks(max: number, count = 5): Array<number> {
  const intervals = Math.max(1, count - 1);
  const rough = Math.max(max, 1) / intervals;
  const digits = Math.floor(Math.log10(rough)) + 1;
  const power = 10 ** digits;
  // The step counts whole units of a tenth (or twentieth) of the power, so no float creeps in.
  const unit = digits === 1 ? power / 10 : power / 20;
  const step = Math.max(1, Math.ceil(Math.ceil(rough / unit - 1e-9) * unit));
  return Array.from({ length: intervals + 1 }, (_, index) => index * step);
}

/**
 * Which of `count` labels along an axis to draw so none touch: always the first and the last, and
 * between them each label that starts at least `minGap` pixels past the one before and ends
 * `minGap` before the last. `at(index)` is a label's middle, `width(index)` how wide it reads.
 */
export function spacedTicks(
  count: number,
  at: (index: number) => number,
  width: (index: number) => number,
  minGap: number,
): Array<number> {
  if (count <= 0) {
    return [];
  }
  const last = count - 1;
  if (last === 0) {
    return [0];
  }
  const left = (index: number) => at(index) - width(index) / 2;
  const right = (index: number) => at(index) + width(index) / 2;
  const shown = [0];
  let edge = right(0);
  for (let index = 1; index < last; index++) {
    if (left(index) >= edge + minGap && right(index) + minGap <= left(last)) {
      shown.push(index);
      edge = right(index);
    }
  }
  if (left(last) >= right(0) + minGap) {
    shown.push(last);
  }
  return shown;
}

/**
 * The smallest and largest of `values` (or of what `valueOf` reads from each), in one pass, and
 * `[Infinity, -Infinity]` when there are none. Spreading a long array into `Math.min` throws past
 * about 120,000 values, so charts read their extents here.
 */
export function valueExtent(values: Iterable<number>): ChartInterval;
export function valueExtent<T>(values: Iterable<T>, valueOf: (each: T) => number): ChartInterval;
export function valueExtent<T>(values: Iterable<T>, valueOf?: (each: T) => number): ChartInterval {
  let low = Infinity;
  let high = -Infinity;
  for (const each of values) {
    const value = valueOf ? valueOf(each) : Number(each);
    if (value < low) {
      low = value;
    }
    if (value > high) {
      high = value;
    }
  }
  return [low, high];
}
