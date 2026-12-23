/**
 * The statistics the distribution charts share: quantiles and the box plot's five numbers, kernel
 * density estimates for violins and ridgelines, empirical CDFs, and the normal distribution's
 * quantiles for QQ plots. Every function takes a sample sorted ascending (`sortedSample`).
 */

/** The percentiles a latency chart marks. */
export const LATENCY_PERCENTILES = [0.5, 0.9, 0.99, 0.999] as const;

/**
 * A sample's finite values, sorted ascending. A log scale can't place zero or below, so
 * `positive` leaves those out.
 */
export function sortedSample(values: ReadonlyArray<number>, positive = false): Float64Array {
  const kept = values.filter((value) => Number.isFinite(value) && (!positive || value > 0));
  return Float64Array.from(kept).sort();
}

/** The value under which `share` of a sorted sample falls, read between neighbors. */
export function quantile(sorted: ArrayLike<number>, share: number): number {
  const count = sorted.length;
  if (count === 0) {
    return Number.NaN;
  }
  const at = (count - 1) * Math.min(1, Math.max(0, share));
  const low = Math.floor(at);
  const high = Math.min(count - 1, low + 1);
  const from = sorted[low] ?? 0;
  return from + (at - low) * ((sorted[high] ?? from) - from);
}

/**
 * The value at `share` with the i-th smallest value at (i + 0.5) / n, the positions a QQ plot puts
 * its points at, so a sample shaped exactly like its reference lands on the line.
 */
function plottingQuantile(sorted: ArrayLike<number>, share: number): number {
  const count = sorted.length;
  const at = Math.min(count - 1, Math.max(0, share * count - 0.5));
  const low = Math.floor(at);
  const from = sorted[low] ?? 0;
  return from + (at - low) * ((sorted[Math.min(count - 1, low + 1)] ?? from) - from);
}

/** A percentile's name: "p50", "p99", "p99.9". */
export function percentileName(share: number): string {
  return `p${Number((share * 100).toFixed(3))}`;
}

/** The share of a sorted sample at or under `value`. */
export function shareAtOrUnder(sorted: ArrayLike<number>, value: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((sorted[middle] ?? 0) <= value) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return sorted.length === 0 ? 0 : low / sorted.length;
}

/** A box plot's numbers for one sample. */
export interface BoxSummary {
  readonly count: number;
  readonly min: number;
  readonly q1: number;
  readonly median: number;
  readonly q3: number;
  readonly max: number;
  readonly mean: number;
  /** Where the whiskers end: the furthest values within 1.5 IQR of the box. */
  readonly low: number;
  readonly high: number;
  /** The values past the whiskers, ascending. */
  readonly outliers: ReadonlyArray<number>;
}

/**
 * The five numbers, the mean, and the whiskers at 1.5 IQR, with the values past them as outliers.
 * The fences are measured in `space`, the scale the plot draws on (`Math.log10` for a log scale),
 * so the whiskers reach as far as they look; quartiles don't change with the scale. Null for an
 * empty sample.
 */
export function boxSummary(
  sorted: ArrayLike<number>,
  space: (value: number) => number = (value) => value,
): BoxSummary | null {
  const count = sorted.length;
  if (count === 0) {
    return null;
  }
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const reach = 1.5 * (space(q3) - space(q1));
  const lowFence = space(q1) - reach;
  const highFence = space(q3) + reach;
  let sum = 0;
  let low = Number.NaN;
  let high = Number.NaN;
  const outliers: Array<number> = [];
  for (let index = 0; index < count; index += 1) {
    const value = sorted[index] ?? 0;
    sum += value;
    const at = space(value);
    if (at < lowFence || at > highFence) {
      outliers.push(value);
    } else {
      low = Number.isNaN(low) ? value : low;
      high = value;
    }
  }
  return {
    count,
    min: sorted[0] ?? 0,
    q1,
    median,
    q3,
    max: sorted[count - 1] ?? 0,
    mean: sum / count,
    low: Number.isNaN(low) ? q1 : low,
    high: Number.isNaN(high) ? q3 : high,
    outliers,
  };
}

/**
 * Silverman's rule of thumb for a kernel's width: 0.9 × the smaller of the standard deviation and
 * IQR / 1.34, × n^-1/5. A sample whose values are all the same gets a sliver, so it still draws.
 */
export function silvermanBandwidth(sorted: ArrayLike<number>): number {
  const count = sorted.length;
  if (count < 2) {
    return Math.abs(sorted[0] ?? 1) * 0.05 || 0.05;
  }
  let sum = 0;
  for (let index = 0; index < count; index += 1) {
    sum += sorted[index] ?? 0;
  }
  const mean = sum / count;
  let squares = 0;
  for (let index = 0; index < count; index += 1) {
    squares += ((sorted[index] ?? 0) - mean) ** 2;
  }
  const deviation = Math.sqrt(squares / (count - 1));
  const iqr = (quantile(sorted, 0.75) - quantile(sorted, 0.25)) / 1.34;
  const spread = Math.min(deviation, iqr > 0 ? iqr : deviation);
  return 0.9 * spread * count ** -0.2 || Math.abs(mean) * 0.05 || 0.05;
}

/** A density estimate: the density at each of evenly spaced points. */
export interface DensityCurve {
  readonly at: Float64Array;
  readonly density: Float64Array;
  /** The highest density, for scaling a curve to its room. */
  readonly peak: number;
  readonly bandwidth: number;
}

const BINS = 512;
const KERNEL_REACH = 4;

/**
 * A Gaussian kernel density estimate of a sorted sample, in the space it's drawn in (take
 * `Math.log10` of each value first for a log scale), at `points` evenly spaced from `from` to
 * `to`. The sample is binned onto a fine grid first, so it costs the same for a hundred values or
 * a million. `bandwidth` defaults to Silverman's rule; `smoothing` scales it.
 */
export function kernelDensity(
  sorted: ArrayLike<number>,
  options: {
    readonly from: number;
    readonly to: number;
    readonly points?: number | undefined;
    readonly bandwidth?: number | undefined;
    readonly smoothing?: number | undefined;
  },
): DensityCurve {
  const points = Math.max(2, options.points ?? 96);
  const bandwidth = (options.bandwidth ?? silvermanBandwidth(sorted)) * (options.smoothing ?? 1);
  const at = new Float64Array(points);
  const density = new Float64Array(points);
  const step = (options.to - options.from) / (points - 1);
  for (let index = 0; index < points; index += 1) {
    at[index] = options.from + index * step;
  }
  const count = sorted.length;
  if (count === 0) {
    return { at, density, peak: 0, bandwidth };
  }
  // Each value is shared between its two nearest bins, so the grid keeps its mean.
  const first = sorted[0] ?? 0;
  const span = (sorted[count - 1] ?? first) - first || bandwidth;
  const width = span / (BINS - 1);
  const weights = new Float64Array(BINS);
  for (let index = 0; index < count; index += 1) {
    const position = ((sorted[index] ?? first) - first) / width;
    const low = Math.min(BINS - 1, Math.floor(position));
    const into = position - low;
    weights[low] = (weights[low] ?? 0) + 1 - into;
    if (low + 1 < BINS) {
      weights[low + 1] = (weights[low + 1] ?? 0) + into;
    }
  }
  const norm = 1 / (count * bandwidth * Math.sqrt(2 * Math.PI));
  let peak = 0;
  for (let index = 0; index < points; index += 1) {
    const x = at[index] ?? 0;
    const lowBin = Math.max(0, Math.floor((x - KERNEL_REACH * bandwidth - first) / width));
    const highBin = Math.min(BINS - 1, Math.ceil((x + KERNEL_REACH * bandwidth - first) / width));
    let sum = 0;
    for (let bin = lowBin; bin <= highBin; bin += 1) {
      const weight = weights[bin] ?? 0;
      if (weight > 0) {
        const u = (x - (first + bin * width)) / bandwidth;
        sum += weight * Math.exp(-0.5 * u * u);
      }
    }
    const value = sum * norm;
    density[index] = value;
    peak = Math.max(peak, value);
  }
  return { at, density, peak, bandwidth };
}

/** A curve's density at `v`, read between its points; zero past its ends. */
export function densityAt(curve: Pick<DensityCurve, "at" | "density">, v: number): number {
  const { at, density } = curve;
  const first = at[0] ?? 0;
  const last = at.at(-1) ?? first;
  if (at.length === 0 || v < first || v > last) {
    return 0;
  }
  const position = ((v - first) / (last - first || 1)) * (at.length - 1);
  const low = Math.floor(position);
  const from = density[low] ?? 0;
  return from + (position - low) * ((density[Math.min(at.length - 1, low + 1)] ?? from) - from);
}

/**
 * Points along a sorted sample's empirical CDF, as [value, share] for a step line: every value for
 * a small sample, or `limit` of them for a large one, half spread over the shares and half over
 * the tail's nines (p90, p99, p99.9), so a log tail view stays as detailed as the body.
 */
export function cdfPoints(
  sorted: ArrayLike<number>,
  limit = 400,
): Array<readonly [value: number, share: number]> {
  const count = sorted.length;
  if (count === 0) {
    return [];
  }
  const indexes = new Set<number>();
  if (count <= limit) {
    for (let index = 0; index < count; index += 1) {
      indexes.add(index);
    }
  } else {
    const half = Math.floor(limit / 2);
    for (let step = 0; step < half; step += 1) {
      indexes.add(Math.round((step / (half - 1)) * (count - 1)));
    }
    // From the median to the last value, evenly in -log10(1 - share).
    const deepest = Math.log10(count);
    for (let step = 0; step < half; step += 1) {
      const nines = Math.log10(2) + (step / (half - 1)) * (deepest - Math.log10(2));
      indexes.add(Math.min(count - 1, Math.round((1 - 10 ** -nines) * count)));
    }
  }
  const points: Array<readonly [number, number]> = [[sorted[0] ?? 0, 0]];
  for (const index of [...indexes].sort((a, b) => a - b)) {
    points.push([sorted[index] ?? 0, (index + 1) / count]);
  }
  return points;
}

/** The standard normal distribution's share at or under `z`, to about seven digits. */
export function normalShare(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return 0.5 * (1 + Math.sign(z) * erf);
}

/** The standard normal distribution's quantile: the z under which `share` falls (Acklam's method). */
export function normalQuantile(share: number): number {
  if (share <= 0) {
    return -Infinity;
  }
  if (share >= 1) {
    return Infinity;
  }
  if (share < 0.02425 || share > 1 - 0.02425) {
    const q = Math.sqrt(-2 * Math.log(Math.min(share, 1 - share)));
    const z = horner(ACKLAM_C, q) / horner([...ACKLAM_D, 1], q);
    return share < 0.5 ? z : -z;
  }
  const q = share - 0.5;
  const r = q * q;
  return (horner(ACKLAM_A, r) * q) / horner([...ACKLAM_B, 1], r);
}

/** A polynomial's value at `x`, its coefficients from the highest power down. */
function horner(coefficients: ReadonlyArray<number>, x: number): number {
  return coefficients.reduce((sum, coefficient) => sum * x + coefficient, 0);
}

const ACKLAM_A = [
  -39.69683028665376, 220.9460984245205, -275.928510446969, 138.357751867269, -30.66479806614716,
  2.506628277459239,
];
const ACKLAM_B = [
  -54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572,
];
const ACKLAM_C = [
  -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734,
  4.374664141464968, 2.938163982698783,
];
const ACKLAM_D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];

/**
 * What a QQ plot compares a sample with: a normal or log-normal distribution fitted to it, or the
 * quantiles of another sample.
 */
export type QqReference =
  | { readonly kind: "normal" }
  | { readonly kind: "lognormal" }
  | { readonly kind: "sample"; readonly sorted: ArrayLike<number> };

/** One point on a QQ plot: a share, the sample's value there, and the reference's. */
export interface QqPoint {
  readonly share: number;
  readonly observed: number;
  readonly expected: number;
}

/** A normal distribution's center and spread (its mean and standard deviation). */
export interface NormalFit {
  readonly center: number;
  readonly spread: number;
}

/**
 * A normal fit that the tail can't drag: centered on the median, as wide as the IQR says
 * (IQR / 1.349 is the standard deviation of a normal), so a slow tail shows as points off the
 * line instead of bending the line toward them. In log10 space for a log-normal.
 */
export function robustNormalFit(sorted: ArrayLike<number>, log: boolean): NormalFit {
  const space = (value: number) => (log ? Math.log10(value) : value);
  const q1 = space(quantile(sorted, 0.25));
  const q3 = space(quantile(sorted, 0.75));
  return { center: space(quantile(sorted, 0.5)), spread: (q3 - q1) / 1.349 };
}

/**
 * The shares a QQ plot reads: each value's (i + 0.5) / n for a sample of `limit` or fewer, or
 * `limit` shares evenly spaced in normal quantiles from the first value's to the last's, so both
 * tails get as many points as the middle.
 */
export function qqShares(count: number, limit = 160): Array<number> {
  if (count <= limit) {
    return Array.from({ length: count }, (_, index) => (index + 0.5) / count);
  }
  const edge = normalQuantile(0.5 / count);
  return Array.from({ length: limit }, (_, index) =>
    normalShare(edge - (2 * edge * index) / (limit - 1)),
  );
}

/** A sorted sample against a reference at the shares `qqShares` picks. */
export function qqPoints(
  sorted: ArrayLike<number>,
  reference: QqReference,
  limit = 160,
): Array<QqPoint> {
  if (sorted.length === 0) {
    return [];
  }
  const fit = robustNormalFit(sorted, reference.kind === "lognormal");
  const expect = (share: number): number => {
    if (reference.kind === "sample") {
      return plottingQuantile(reference.sorted, share);
    }
    const z = fit.center + fit.spread * normalQuantile(share);
    return reference.kind === "lognormal" ? 10 ** z : z;
  };
  return qqShares(sorted.length, limit).map((share) => ({
    share,
    observed: plottingQuantile(sorted, share),
    expected: expect(share),
  }));
}

/**
 * How far each point is off the line y = x, in units of the sample's spread in `space`
 * (IQR / 1.349): 0 on the line, positive above it (slower than expected), negative below.
 */
export function qqDeviations(
  points: ReadonlyArray<QqPoint>,
  sorted: ArrayLike<number>,
  space: (value: number) => number = (value) => value,
): Array<number> {
  const spread = (space(quantile(sorted, 0.75)) - space(quantile(sorted, 0.25))) / 1.349 || 1;
  return points.map((point) => (space(point.observed) - space(point.expected)) / spread);
}
