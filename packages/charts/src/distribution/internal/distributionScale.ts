import { logSpace, roundTop } from "../../core/axes.ts";
import type { ChartInterval } from "../../internal/scale.ts";
import type { DistributionScale } from "../distribution.ts";

/** A value in the scale's data space: its `log10` on a log scale. */
export function distributionSpace(scale: DistributionScale): (value: number) => number {
  return scale === "log" ? logSpace : (value) => value;
}

/** A value back from the scale's data space. */
export function fromDistributionSpace(scale: DistributionScale): (at: number) => number {
  return scale === "log" ? (at) => 10 ** at : (at) => at;
}

/**
 * The value axis' extent in the scale's data space for values from `min` to `max`: a little past
 * both ends on a log scale, and on a linear one from zero, or a round number past the bottom when
 * values fall below zero, to a round number past the top.
 */
export function distributionValueDomain(
  min: number,
  max: number,
  scale: DistributionScale,
): ChartInterval {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return scale === "log" ? [0, 3] : [0, 1000];
  }
  if (scale === "linear") {
    const low = min < 0 ? -roundTop(-min * 1.05) : 0;
    const high = max > 0 || low === 0 ? roundTop(Math.max(max, Number.MIN_VALUE) * 1.05) : 0;
    return [low, high];
  }
  const low = logSpace(Math.max(min, Number.MIN_VALUE));
  const high = logSpace(Math.max(max, Number.MIN_VALUE));
  const pad = Math.max(0.05, (high - low) * 0.04);
  return [low - pad, high + pad];
}

/** The smallest and largest value across samples sorted ascending. */
export function distributionSampleRange(
  samples: Iterable<Float64Array>,
): readonly [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const sorted of samples) {
    if (sorted.length > 0) {
      min = Math.min(min, sorted[0] ?? Infinity);
      max = Math.max(max, sorted.at(-1) ?? -Infinity);
    }
  }
  return [min, max];
}
