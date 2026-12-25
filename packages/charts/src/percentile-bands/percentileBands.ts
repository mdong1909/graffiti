import { logSpace, roundTop } from "../core/axes.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartInterval } from "../internal/scale.ts";
import { timeMarkerKeyStep } from "../internal/timeMarkerKeys.ts";

/** A moment's latency: half of requests finished within p50, 90% within p90, 99% within p99, in ms. */
export interface PercentileSample {
  readonly at: number;
  readonly p50: number;
  readonly p90: number;
  readonly p99: number;
}

/** Something marked on the bands where it happened: a deploy, a rollback. */
export interface PercentileMarker {
  readonly id: string;
  readonly at: number;
  readonly title: string;
  /** What kind it is, as its legend entry names it: "Deploys". */
  readonly kind: string;
  readonly color: ChartColor;
}

export type PercentileId = "p50" | "p90" | "p99";

/** The lines, slowest first so the median draws on top; the median is a little heavier. */
export const PERCENTILES: ReadonlyArray<{
  readonly id: PercentileId;
  readonly color: ChartColor;
  readonly width: number;
}> = [
  { id: "p99", color: "grape", width: 1.5 },
  { id: "p90", color: "orange", width: 1.5 },
  { id: "p50", color: "blue", width: 2 },
];

/**
 * What a mark on the bands stands for: a sample's column, or one of the caller's markers. Each `id`
 * is what `selected` takes: `sampleId(sample)` (`minute-<at>`), or the marker's own id.
 */
export type PercentileDatum =
  | { readonly kind: "sample"; readonly id: string; readonly sample: PercentileSample }
  | { readonly kind: "marker"; readonly id: string; readonly marker: PercentileMarker };

export type PercentileScale = "log" | "linear";

/** A latency's y in data space. */
export function latencyY(ms: number, scale: PercentileScale): number {
  return scale === "log" ? logSpace(Math.max(1, ms)) : ms;
}

/**
 * The y domain: on a log scale from the power of ten under the fastest median to the slowest p99
 * rounded up, so the median and the tail both read; on a linear one from zero.
 */
export function latencyDomain(
  samples: ReadonlyArray<PercentileSample>,
  scale: PercentileScale,
): ChartInterval {
  let low = Infinity;
  let high = 0;
  for (const sample of samples) {
    low = Math.min(low, sample.p50);
    high = Math.max(high, sample.p99);
  }
  if (!Number.isFinite(low)) {
    return scale === "log" ? [0, 3] : [0, 1000];
  }
  const top = roundTop(high);
  return scale === "log" ? [Math.floor(logSpace(Math.max(1, low))), logSpace(top)] : [0, top];
}

/** The time between samples, for each sample's column. */
export function sampleStep(samples: ReadonlyArray<PercentileSample>): number {
  const first = samples[0];
  const second = samples[1];
  return first && second ? second.at - first.at : 60_000;
}

/** The sample nearest a moment, or undefined outside them. */
export function sampleAt(
  samples: ReadonlyArray<PercentileSample>,
  at: number,
): PercentileSample | undefined {
  const first = samples[0];
  if (!first) {
    return undefined;
  }
  return samples[Math.round((at - first.at) / sampleStep(samples))];
}

/** A sample's column id, shared with linked charts. */
export function sampleId(sample: PercentileSample): string {
  return `minute-${sample.at}`;
}

/**
 * Where the arrow keys go from a sample or a marker: left and right step a sample, up reaches the
 * nearest marker, which step between themselves, and down goes back to the sample under one.
 */
export function neighborMark(
  samples: ReadonlyArray<PercentileSample>,
  markers: ReadonlyArray<PercentileMarker>,
  datum: PercentileDatum,
  direction: "left" | "right" | "up" | "down",
): string | null {
  const marked = timeMarkerKeyStep(
    markers,
    datum.kind === "marker" ? { marker: datum.marker.id } : { at: datum.sample.at },
    direction,
  );
  if (marked !== undefined) {
    if (marked === null || "marker" in marked) {
      return marked && marked.marker;
    }
    const under = sampleAt(samples, marked.at);
    return under ? sampleId(under) : null;
  }
  const here = datum.kind === "sample" ? sampleAt(samples, datum.sample.at) : null;
  if (!here || direction === "up" || direction === "down") {
    return null;
  }
  const next = samples[samples.indexOf(here) + (direction === "right" ? 1 : -1)];
  return next ? sampleId(next) : null;
}
