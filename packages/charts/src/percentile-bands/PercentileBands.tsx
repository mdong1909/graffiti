import { timeOfDayLabel, timeRangeLabel } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Stack, Text, useMatches } from "@mantine/core";
import {
  ChartLineIcon,
  ChartLineUpIcon,
  CopyIcon,
  EyeIcon,
  EyeSlashIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { resetZoomAction, zoomToAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { formatElapsed } from "../core/format.ts";
import { timeLink } from "../core/link.tsx";
import { paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import type { ChartTheme } from "../core/theme.ts";
import { useScopedTimeView } from "../core/time.tsx";
import type { TimeRange } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import type { ChartTransform } from "../core/transform.ts";
import {
  PERCENTILES,
  latencyDomain,
  latencyY,
  neighborMark,
  sampleAt,
  sampleStep,
} from "./percentileBands.ts";
import type {
  PercentileDatum,
  PercentileMarker,
  PercentileSample,
  PercentileScale,
} from "./percentileBands.ts";
import { percentileLayout } from "./percentileLayout.ts";

export type PercentileBandsProps = ChartCardOrLabel & {
  /** Samples at a steady step across the range, oldest first. */
  samples: ReadonlyArray<PercentileSample>;
  range: TimeRange;
  /** Deploys, rollbacks, and the like, drawn where they happened. */
  markers?: ReadonlyArray<PercentileMarker> | undefined;
  /** The time axis over the plot; leave it out under a `TimeAxis` shared with other charts. */
  axis?: boolean | undefined;
  height?: number | undefined;
  /** A sample's or a marker's own items, before the chart's. */
  actions?: ((datum: PercentileDatum) => ReadonlyArray<Action>) | undefined;
  /** The selected mark's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: PercentileDatum | null) => void) | undefined;
};

const ZOOM_AROUND = 15 * 60_000;

/** A sample's three values in words: "p99 1.20 s, p90 410 ms, p50 42 ms". */
function values(sample: PercentileSample): string {
  return PERCENTILES.map((line) => `${line.id} ${formatElapsed(sample[line.id])}`).join(", ");
}
const DOT_RADIUS = 3.5;

/**
 * Latency as p50, p90, and p99 lines over a band from the median to the tail, on a log scale so
 * both read, with deploys and rollbacks marked: a change that slows the slowest requests shows even
 * when the median holds. Hover reads a sample's three values; click picks it for linked charts.
 */
export function PercentileBands(props: PercentileBandsProps): ReactElement {
  return (
    <TimeScope full={props.range}>
      <PercentileBandsBody {...props} />
    </TimeScope>
  );
}

/** Nothing, as one value, so a default keeps what depends on it from rerunning. */
const NO_MARKERS: ReadonlyArray<PercentileMarker> = [];

function PercentileBandsBody({
  samples,
  range,
  markers = NO_MARKERS,
  axis = true,
  height = 200,
  actions: datumActions,
  selected,
  initialSelected,
  onSelect,
  ...props
}: PercentileBandsProps): ReactElement {
  const named = resolveChartCard(props, { icon: TimerIcon, color: "grape" });
  const sync = useScopedTimeView();
  const clock = useTimeClock();
  const gutter = useMatches({ base: 96, sm: 132 });
  const [scale, setScale] = useState<PercentileScale>("log");
  const [band, setBand] = useState(true);
  const domain = useMemo(() => latencyDomain(samples, scale), [samples, scale]);

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<PercentileDatum>> => {
      const [from, to] = frame.view.x;
      return percentileLayout(samples, markers, {
        scale,
        band,
        domain,
        width: frame.width,
        pixelOf: (at) => ((at - from) / (to - from || 1)) * frame.width,
      });
    },
    [samples, markers, scale, band, domain],
  );

  const time = (at: number) => timeOfDayLabel(at, clock);
  const describe = (datum: PercentileDatum) =>
    datum.kind === "sample"
      ? `${time(datum.sample.at)}: ${values(datum.sample)}`
      : `${datum.marker.title}, ${time(datum.marker.at)}`;

  const tooltip = (datum: PercentileDatum): ChartTip =>
    datum.kind === "sample"
      ? {
          label: time(datum.sample.at),
          items: PERCENTILES.map((line) => ({
            id: line.id,
            label: line.id,
            value: formatElapsed(datum.sample[line.id]),
            color: paintCss({ color: line.color }),
          })),
        }
      : {
          label: datum.marker.title,
          items: [
            {
              id: "kind",
              label: datum.marker.kind,
              value: time(datum.marker.at),
              color: paintCss({ color: datum.marker.color }),
            },
          ],
        };

  const zoomAround = (at: number) => sync.setView({ from: at - ZOOM_AROUND, to: at + ZOOM_AROUND });
  const actions = (datum: PercentileDatum): Array<Action> => {
    const at = datum.kind === "sample" ? datum.sample.at : datum.marker.at;
    return [
      ...(datumActions?.(datum) ?? []),
      zoomToAction(() => zoomAround(at), "Zoom in here"),
      ...(datum.kind === "sample"
        ? [
            {
              group: "copy" as const,
              label: "Copy values",
              icon: CopyIcon,
              copy: `${time(at)} ${values(datum.sample)}`,
            },
          ]
        : []),
    ];
  };

  const options = (): Array<Action> => [
    {
      group: "other",
      label: scale === "log" ? "Use a linear scale" : "Use a log scale",
      icon: scale === "log" ? ChartLineIcon : ChartLineUpIcon,
      onSelect: () => setScale(scale === "log" ? "linear" : "log"),
    },
    {
      group: "other",
      label: band ? "Hide the band" : "Show the band",
      icon: band ? EyeSlashIcon : EyeIcon,
      onSelect: () => setBand(!band),
    },
  ];
  const zoomed = sync.view.to - sync.view.from < sync.full.to - sync.full.from;

  // Dots on each line at the moment under the cursor, as the shared cursor moves.
  const overlay = (
    ctx: CanvasRenderingContext2D,
    t: ChartTransform,
    theme: ChartTheme,
    cursor: number | null,
  ) => {
    const cursorSample = cursor !== null ? sampleAt(samples, cursor) : undefined;
    if (!cursorSample) {
      return;
    }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = theme.paint("panel");
    for (const line of PERCENTILES) {
      ctx.beginPath();
      ctx.arc(
        t.x(cursorSample.at),
        t.y(latencyY(cursorSample[line.id], scale)),
        DOT_RADIUS,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = theme.paint({ color: line.color });
      ctx.fill();
      ctx.stroke();
    }
  };

  const summary = useMemo(() => {
    const extremes = (id: "p50" | "p99") => {
      let low = Infinity;
      let high = 0;
      let highAt = 0;
      for (const sample of samples) {
        low = Math.min(low, sample[id]);
        if (sample[id] > high) {
          high = sample[id];
          highAt = sample.at;
        }
      }
      return `${id} from ${formatElapsed(low)} to ${formatElapsed(high)} at ${timeOfDayLabel(highAt, clock)}`;
    };
    const span = timeRangeLabel(range.from, range.to, clock);
    if (samples.length === 0) {
      return `No latency ${span}.`;
    }
    const marked =
      markers.length > 0
        ? `; ${markers.map((marker) => `${marker.title} at ${timeOfDayLabel(marker.at, clock)}`).join(", ")}`
        : "";
    return `p50, p90, and p99 ${span}: ${extremes("p50")}, ${extremes("p99")}${marked}.`;
  }, [samples, markers, range.from, range.to, clock]);

  const kinds = [...new Map(markers.map((marker) => [marker.kind, marker.color])).entries()];
  const body = (
    <Stack gap="xs">
      {axis ? (
        <Box pl={gutter}>
          <TimeAxis />
        </Box>
      ) : null}
      <Box style={{ position: "relative" }}>
        <Chart<PercentileDatum>
          label={named.label}
          summary={summary}
          height={height}
          x={{ domain: [range.from, range.to], spec: { type: "time" }, zoom: true, grid: true }}
          y={{
            domain,
            spec:
              scale === "log"
                ? { type: "log", format: formatElapsed }
                : { type: "linear", format: formatElapsed },
            labels: gutter,
            grid: true,
          }}
          layout={layout}
          detail={(view) => Math.round(Math.log2(view.x[1] - view.x[0]) * 4)}
          describe={describe}
          tooltip={tooltip}
          actions={actions}
          chartActions={options}
          navigate={(datum, direction) => neighborMark(samples, markers, datum, direction)}
          selected={selected}
          initialSelected={initialSelected}
          onSelect={(datum) => {
            sync.setSelection(
              datum?.kind === "sample"
                ? { from: datum.sample.at, to: datum.sample.at + sampleStep(samples) }
                : null,
            );
            onSelect?.(datum);
          }}
          onActivate={(datum) =>
            zoomAround(datum.kind === "sample" ? datum.sample.at : datum.marker.at)
          }
          link={(datum) =>
            datum.kind === "sample"
              ? timeLink(time(datum.sample.at), {
                  from: datum.sample.at,
                  to: datum.sample.at + sampleStep(samples),
                })
              : {
                  kind: "event",
                  id: datum.marker.id,
                  label: datum.marker.title,
                  at: datum.marker.at,
                }
          }
          overlay={overlay}
          style={{ cursor: "crosshair" }}
        />
        <Text
          fz="xs"
          fw={600}
          style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
        >
          Latency
        </Text>
      </Box>
      <Box pl={gutter}>
        <ChartLegend
          align="start"
          items={[
            ...PERCENTILES.map((line) => ({
              id: line.id,
              label: line.id,
              color: paintCss({ color: line.color }),
            })),
            ...kinds.map(([kind, color]) => ({
              id: kind,
              label: kind,
              color: paintCss({ color }),
            })),
          ]}
        />
      </Box>
    </Stack>
  );
  return (
    <ChartCardOrBare
      card={named.card}
      actions={() => [
        ...options(),
        ...(zoomed ? [resetZoomAction(() => sync.setView(sync.full))] : []),
      ]}
    >
      {body}
    </ChartCardOrBare>
  );
}

export type { PercentileDatum, PercentileMarker, PercentileSample } from "./percentileBands.ts";
