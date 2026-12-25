import { logSpace } from "../core/axes.ts";
import type { DistributionGroup } from "../distribution/distribution.ts";
import type { ChartInterval } from "../internal/scale.ts";

/**
 * What a cumulative distribution's mark is, as `onSelect` and `actions` hand it back: a reading of
 * every curve at one value, a percentile's dot on your series, or your series' curve. A curve's
 * `id` is its series' own id; a reading's and a dot's are the chart's own, so `selected={datum.id}`
 * finds them again.
 */
export type CdfDatum =
  | { readonly kind: "value"; readonly id: string; readonly value: number }
  | {
      readonly kind: "percentile";
      readonly id: string;
      readonly series: DistributionGroup;
      /** The percentile as a share: 0.99 for p99. */
      readonly share: number;
    }
  | { readonly kind: "series"; readonly id: string; readonly series: DistributionGroup };

/** What the y axis shows: the share at or under each value, or the share over it on a log scale. */
export type CdfView = "cdf" | "tail";

/** Where a share sits on the y axis: itself, or the log of what's left over it in the tail view. */
export function cdfY(share: number, view: CdfView, floor: number): number {
  return view === "cdf" ? share : Math.max(floor, logSpace(Math.max(0, 1 - share)));
}

/**
 * The tail view's y extent: from the power of ten under one value in the largest sample (the
 * smallest share over a value it can show) up to 100%.
 */
export function tailDomain(largest: number): ChartInterval {
  return [Math.floor(logSpace(1 / Math.max(10, largest))), 0];
}

/** The edges of `count` even slices of the value axis, for reading the curves anywhere along it. */
export function cdfColumns(domain: ChartInterval, count: number): Array<number> {
  return Array.from(
    { length: count + 1 },
    (_, index) => domain[0] + ((domain[1] - domain[0]) * index) / count,
  );
}
