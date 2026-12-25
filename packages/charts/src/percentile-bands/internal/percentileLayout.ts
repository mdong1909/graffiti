import { crosshairMark } from "../../core/internal/crosshair.ts";
import type { ChartMark } from "../../core/scene.ts";
import type { ChartPoint } from "../../internal/curve.ts";
import type { ChartInterval } from "../../internal/scale.ts";
import { PERCENTILES, latencyY, sampleId } from "../percentileBands.ts";
import type {
  PercentileDatum,
  PercentileId,
  PercentileMarker,
  PercentileSample,
  PercentileScale,
} from "../percentileBands.ts";

/** Pixels a marker's title needs before the next marker. */
const LABEL_ROOM = 84;

export interface PercentileLayoutOptions {
  readonly scale: PercentileScale;
  readonly band: boolean;
  readonly domain: ChartInterval;
  /** Where markers sit in pixels at the current zoom, to tell which titles fit. */
  readonly pixelOf: (at: number) => number;
  readonly width: number;
}

/**
 * The band from p99 down to p50 behind the three lines, a column per sample to point at, and
 * each marker as a dashed rule, titled where its title fits before the next one.
 */
export function percentileLayout(
  samples: ReadonlyArray<PercentileSample>,
  markers: ReadonlyArray<PercentileMarker>,
  options: PercentileLayoutOptions,
): Array<ChartMark<PercentileDatum>> {
  const { scale, domain } = options;
  const line = (id: PercentileId): Array<ChartPoint> =>
    samples.map((sample) => [sample.at, latencyY(sample[id], scale)]);
  const marks: Array<ChartMark<PercentileDatum>> = [];
  if (options.band && samples.length > 0) {
    marks.push({
      kind: "path",
      points: line("p99"),
      close: { along: line("p50") },
      curve: "monotone",
      fill: { color: "grape", part: "fill" },
      opacity: 0.5,
      layer: "back",
    });
  }
  for (const percentile of PERCENTILES) {
    marks.push({
      kind: "path",
      points: line(percentile.id),
      curve: "monotone",
      stroke: { color: percentile.color },
      lineWidth: percentile.width,
    });
  }
  marks.push(
    crosshairMark<PercentileDatum>({
      steps: samples.map((sample) => ({
        at: sample.at,
        id: sampleId(sample),
        datum: { kind: "sample", id: sampleId(sample), sample },
      })),
      y: domain,
    }),
  );
  const sorted = [...markers].sort((a, b) => a.at - b.at);
  sorted.forEach((marker, index) => {
    const next = sorted[index + 1];
    const x = options.pixelOf(marker.at);
    const room = (next ? Math.min(options.width, options.pixelOf(next.at)) : options.width) - x;
    marks.push({
      kind: "rule",
      axis: "x",
      at: marker.at,
      id: marker.id,
      datum: { kind: "marker", id: marker.id, marker },
      stroke: { color: marker.color },
      fill: { color: marker.color },
      lineWidth: 1.5,
      dash: [3, 3],
      label: room > LABEL_ROOM ? marker.title : undefined,
      layer: "front",
    });
  });
  return marks;
}
