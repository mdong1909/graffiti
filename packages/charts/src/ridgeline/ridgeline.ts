import type { ChartDirection } from "../core/internal/sceneIndex.ts";
import { kernelDensity } from "../distribution/stats.ts";
import type { DensityCurve } from "../distribution/stats.ts";
import type { ChartInterval } from "../internal/scale.ts";
import { valueExtent } from "../internal/scale.ts";

/** How ridges are scaled: each to the same height, or all to one so their areas compare. */
export type RidgeScaling = "height" | "area";

const POINTS = 120;

/**
 * Each group's density across the whole value axis (in the scale's space), so every ridge starts
 * and ends at the same place and only its shape differs.
 */
export function ridgeCurves(
  spaced: ReadonlyArray<Float64Array>,
  domain: ChartInterval,
  smoothing = 1,
): Array<DensityCurve> {
  return spaced.map((sample) =>
    kernelDensity(sample, { from: domain[0], to: domain[1], points: POINTS, smoothing }),
  );
}

/**
 * What each ridge's density is multiplied by for a height of 1 row at its peak: its own peak with
 * `height`, or the tallest ridge's with `area`, so a tight distribution stands taller than a
 * spread-out one holding as many values.
 */
export function ridgeScales(
  curves: ReadonlyArray<DensityCurve>,
  scaling: RidgeScaling,
): Array<number> {
  const tallest = Math.max(0, valueExtent(curves, (curve) => curve.peak)[1]);
  return curves.map((curve) => {
    const peak = scaling === "height" ? curve.peak : tallest;
    return peak > 0 ? 1 / peak : 0;
  });
}

/** The row the arrow keys move to: up and down through the ridges, nothing left or right. */
export function ridgeStep(slot: number, direction: ChartDirection, count: number): number | null {
  const next = direction === "up" ? slot - 1 : direction === "down" ? slot + 1 : -1;
  return next >= 0 && next < count ? next : null;
}
