import { logSpace } from "../core/axes.ts";
import { roundTop } from "../core/axes.ts";
import { markId } from "../core/internal/markId.ts";
import type { DistributionGroup, DistributionScale } from "../distribution/distribution.ts";
import { distributionValueDomain } from "../distribution/internal/distributionScale.ts";
import { normalQuantile } from "../distribution/stats.ts";
import type { NormalFit, QqPoint } from "../distribution/stats.ts";
import type { ChartInterval } from "../internal/scale.ts";

/** What a QQ plot compares each group with: a normal fit, a log-normal fit, or its `before` sample. */
export type QqComparison = "normal" | "lognormal" | "before";

/**
 * A point on a QQ plot, as `onSelect` and `actions` hand it back: your group, its place among the
 * group's points, and the point itself (its percentile, the value seen, and the value expected).
 * Its `id` is `qqPointId(group.id, index)`, so `selected={datum.id}` finds it again.
 */
export interface QqDatum {
  readonly id: string;
  readonly group: DistributionGroup;
  readonly index: number;
  readonly point: QqPoint;
}

/** A point's mark id, from its group's own id, so a selection stays with its group when groups move. */
export const qqPointId = (group: string, index: number): string => markId("point", group, index);

/** The percentiles a fit's x axis marks, placed at their normal quantiles. */
export const QQ_PERCENTILE_TICKS = [0.001, 0.01, 0.1, 0.5, 0.9, 0.99, 0.999] as const;

/**
 * A fit's x extent in normal quantiles: as far either side of the median as the most extreme
 * share any group reaches, and at least one standard deviation, with a little room past it.
 */
export function zDomain(shares: Iterable<number>): ChartInterval {
  let reach = 1;
  for (const share of shares) {
    reach = Math.max(reach, Math.abs(normalQuantile(share)));
  }
  return [-reach - 0.25, reach + 0.25];
}

/**
 * The value a fit expects at each of `steps` normal quantiles across `domain`, for drawing the
 * line its points would sit on: straight in z, and in log10 for a log-normal.
 */
export function fitLine(
  fit: NormalFit,
  log: boolean,
  domain: ChartInterval,
  steps = 64,
): Array<readonly [number, number]> {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const z = domain[0] + ((domain[1] - domain[0]) * index) / steps;
    const value = fit.center + fit.spread * z;
    return [z, log ? 10 ** value : value] as const;
  });
}

/** How far off the line y = x a point is before it counts as off it, in the sample's spreads. */
export const QQ_OFF_LINE = 0.25;

/**
 * A QQ point's percentile, to the digits its tail needs: two significant figures of what's left
 * on its side, so "p50", "p93", "p99.3", and "p99.97" rather than "p99.317".
 */
export function qqPercentile(share: number): string {
  const percent = share * 100;
  const tail = Math.min(percent, 100 - percent);
  const digits = tail > 0 ? Math.max(0, 1 - Math.floor(Math.log10(tail))) : 0;
  return `p${Number(percent.toFixed(Math.min(digits, 4)))}`;
}

/**
 * One extent for both axes, so the line y = x runs corner to corner: past every observed and
 * expected value on a log scale (non-positive ones can't be placed there), or from zero, or below
 * it when a normal fit expects negative values, to a round number on a linear one.
 */
export function qqDomain(values: ReadonlyArray<number>, scale: DistributionScale): ChartInterval {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (Number.isFinite(value) && (scale === "linear" || value > 0)) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  if (scale === "log" || !Number.isFinite(min) || min >= 0) {
    return distributionValueDomain(min, max, scale);
  }
  return [-roundTop(-min * 1.05), roundTop(Math.max(max, Number.MIN_VALUE) * 1.05)];
}

/** The space a comparison measures distance from the line in: log for a log-normal fit or scale. */
export function qqSpace(
  comparison: QqComparison,
  scale: DistributionScale,
): (value: number) => number {
  const log = comparison === "lognormal" || (comparison === "before" && scale === "log");
  return log ? logSpace : (value) => value;
}

/** Where a group's slow tail leaves the line, and which way. */
export interface QqDeparture {
  /** The share of the first point in the run of points off the line that ends the sample. */
  readonly share: number;
  /** Slower than expected (above the line), or faster (under it). */
  readonly direction: "slower" | "faster";
}

/**
 * Where the top of a sample leaves the line: the first point of the run of points off it on the
 * same side that reaches the last one, or nothing when the last point is on the line or the run
 * is shorter than `minRun` (one slow request isn't a tail).
 */
export function qqDeparture(
  points: ReadonlyArray<QqPoint>,
  deviations: ReadonlyArray<number>,
  threshold = QQ_OFF_LINE,
  minRun = 5,
): QqDeparture | null {
  const last = deviations.at(-1) ?? 0;
  let start = deviations.length;
  while (start > 0) {
    const deviation = deviations[start - 1] ?? 0;
    if (Math.abs(deviation) <= threshold || Math.sign(deviation) !== Math.sign(last)) {
      break;
    }
    start -= 1;
  }
  if (deviations.length - start < minRun) {
    return null;
  }
  return { share: points[start]?.share ?? 1, direction: last > 0 ? "slower" : "faster" };
}

/** The index in `shares` nearest `share`, for moving between groups at the same percentile. */
export function nearestShare(shares: ReadonlyArray<number>, share: number): number {
  let best = 0;
  for (let index = 1; index < shares.length; index += 1) {
    if (Math.abs((shares[index] ?? 0) - share) < Math.abs((shares[best] ?? 0) - share)) {
      best = index;
    }
  }
  return best;
}
