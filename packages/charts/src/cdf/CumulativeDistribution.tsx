import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import {
  ArrowsLeftRightIcon,
  ChartLineIcon,
  ChartLineUpIcon,
  CopyIcon,
  RulerIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { zoomToAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartMarkZoom, ChartTip } from "../core/Chart.tsx";
import { crosshairMark } from "../core/crosshair.ts";
import { formatCount, formatElapsed, formatPercent } from "../core/format.ts";
import { useChartLink } from "../core/link.tsx";
import { markId } from "../core/markId.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import type { ChartTheme } from "../core/theme.ts";
import type { ChartTransform } from "../core/transform.ts";
import {
  groupColor,
  groupLink,
  linksToGroup,
  valueAxisSpec,
} from "../distribution/distribution.ts";
import type { DistributionGroup, DistributionScale } from "../distribution/distribution.ts";
import {
  distributionSampleRange,
  distributionSpace,
  distributionValueDomain,
  fromDistributionSpace,
} from "../distribution/distributionScale.ts";
import {
  LATENCY_PERCENTILES,
  cdfPoints,
  percentileName,
  quantile,
  shareAtOrUnder,
  sortedSample,
} from "../distribution/stats.ts";
import { valueExtent } from "../scale.ts";
import { cdfColumns, cdfY, tailDomain } from "./cdf.ts";
import type { CdfDatum, CdfView } from "./cdf.ts";

export type CumulativeDistributionProps = ChartCardOrLabel & {
  /** One curve each: routes, releases, regions. */
  series: ReadonlyArray<DistributionGroup>;
  /** What one value is: "requests". */
  noun?: string | undefined;
  /** How a value reads; durations in milliseconds by default. */
  format?: ((value: number) => string) | undefined;
  /** Values the log scale marks, for units that don't step by ten. */
  ticks?: ReadonlyArray<number> | undefined;
  /** The whole distribution, or the tail (1 − CDF) on a log scale; the menu switches it. */
  initialView?: CdfView | undefined;
  height?: number | undefined;
  /** The selected mark's id (`CdfDatum["id"]`, a series' id for its curve), when you keep it. */
  selected?: string | null | undefined;
  /** The mark selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: CdfDatum | null) => void) | undefined;
  /** Menu items for a reading or a percentile, beside the chart's own. */
  actions?: ((datum: CdfDatum) => ReadonlyArray<Action>) | undefined;
};

/** How many slices of the value axis the pointer and the keys read the curves at. */
const CDF_COLUMNS = 240;
const LEFT = 52;
const BOTTOM = 22;
const LABEL_GAP = 12;
const DOT_RADIUS = 3.5;
const valueId = (index: number) => markId("value", index);
const NO_SERIES: DistributionGroup = { id: "", label: "", values: [] };

/**
 * Latency as each series' share of requests at or under every value: an empirical CDF on a log
 * axis, with p50, p90, p99, and p99.9 marked on each curve. Hover anywhere to read every series
 * at that value ("92.4% of requests under 240 ms"); the menu switches to the tail (1 − CDF on a
 * log scale), where the nines spread out. The table under it lists each series' percentiles and
 * hides a series on a click.
 */
export function CumulativeDistribution({
  series,
  noun = "requests",
  format,
  ticks,
  initialView = "cdf",
  height = 240,
  selected,
  initialSelected,
  onSelect,
  actions: ownActions,
  ...named
}: CumulativeDistributionProps): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: ChartLineUpIcon, color: "teal" });
  const { region } = useTimeClock();
  const valueText = format ?? formatElapsed;
  const count = (value: number) => formatCount(value, region);
  const percent = (share: number) => formatPercent(share, region);
  const link = useChartLink();
  const [view, setView] = useState<CdfView>(initialView);
  const [scale, setScale] = useState<DistributionScale>("log");
  const [marked, setMarked] = useState(true);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [reading, setReading] = useState<number | null>(null);
  const space = useMemo(() => distributionSpace(scale), [scale]);
  const fromSpace = useMemo(() => fromDistributionSpace(scale), [scale]);

  const samples = useMemo(
    () => series.map((each) => sortedSample(each.values, scale === "log")),
    [series, scale],
  );
  const indexes = useMemo(() => new Map(series.map((each, index) => [each.id, index])), [series]);
  const colors = useMemo(
    (): ReadonlyArray<ChartColor> => series.map((each, index) => groupColor(each, index)),
    [series],
  );
  const shown = useMemo(
    () => series.flatMap((each, index) => (hidden.has(each.id) ? [] : [index])),
    [series, hidden],
  );
  const domain = useMemo(
    () => distributionValueDomain(...distributionSampleRange(samples), scale),
    [samples, scale],
  );
  const largest = Math.max(0, valueExtent(samples, (sorted) => sorted.length)[1]);
  const yDomain = useMemo(
    () => (view === "cdf" ? ([0, 1] as const) : tailDomain(largest)),
    [view, largest],
  );
  const floor = yDomain[0];
  const lines = useMemo(() => samples.map((sorted) => cdfPoints(sorted)), [samples]);

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<CdfDatum>> => {
      const marks: Array<ChartMark<CdfDatum>> = [];
      const y = (share: number) => cdfY(share, view, floor);
      // The percentiles' guides, each labeled where it's clear of the one before.
      if (marked) {
        let lastPixel = -Infinity;
        for (const share of LATENCY_PERCENTILES) {
          const at = y(share);
          const pixel = ((yDomain[1] - at) / (yDomain[1] - yDomain[0])) * frame.height;
          const labeled = Math.abs(pixel - lastPixel) >= LABEL_GAP;
          marks.push({
            kind: "rule",
            axis: "y",
            at,
            stroke: "grid",
            dash: [2, 3],
            layer: "back",
            label: labeled ? percentileName(share) : undefined,
          });
          lastPixel = labeled ? pixel : lastPixel;
        }
      }
      // A step every few pixels, for reading every curve at its value; the keys start at the median.
      const edges = cdfColumns(domain, CDF_COLUMNS);
      const median = space(quantile(samples[shown[0] ?? 0] ?? [], 0.5));
      marks.push(
        crosshairMark<CdfDatum>({
          steps: edges.slice(0, -1).map((from, index) => {
            const middle = (from + (edges[index + 1] ?? from)) / 2;
            return {
              at: middle,
              id: valueId(index),
              datum: { kind: "value", id: valueId(index), value: fromSpace(middle) },
            };
          }),
          y: yDomain,
          first: Math.max(0, edges.findIndex((edge) => edge > median) - 1),
        }),
      );
      for (const index of shown) {
        const points = (lines[index] ?? [])
          .filter(([, share]) => view === "cdf" || share < 1)
          .map(([value, share]) => [space(value), y(share)] as const);
        const paint = colors[index] ?? "gray";
        const each = series[index];
        if (!each) {
          continue;
        }
        marks.push({
          kind: "custom",
          id: each.id,
          datum: { kind: "series", id: each.id, series: each },
          box: {
            x: domain[0],
            w: domain[1] - domain[0],
            y: yDomain[0],
            h: yDomain[1] - yDomain[0],
          },
          draw: (ctx, t, theme) => {
            ctx.beginPath();
            points.forEach(([px, py], at) => {
              if (at === 0) {
                ctx.moveTo(t.x(px), t.y(py));
              } else {
                // A step: along at the share before, then up at the value.
                ctx.lineTo(t.x(px), t.y(points[at - 1]?.[1] ?? py));
                ctx.lineTo(t.x(px), t.y(py));
              }
            });
            ctx.lineWidth = 2;
            ctx.lineJoin = "round";
            ctx.strokeStyle = theme.paint({ color: paint });
            ctx.stroke();
          },
          // The columns read every curve at once, so a curve itself is never what's pointed at.
          hit: () => false,
        });
        if (marked) {
          for (const share of LATENCY_PERCENTILES) {
            const sorted = samples[index] ?? new Float64Array();
            if (sorted.length * (1 - share) < 1) {
              continue;
            }
            const id = markId("percentile", each.id, share);
            marks.push({
              kind: "point",
              id,
              datum: { kind: "percentile", id, series: each, share },
              x: space(quantile(sorted, share)),
              y: y(share),
              r: DOT_RADIUS,
              fill: { color: paint },
              stroke: "panel",
              lineWidth: 1.5,
              layer: "front",
            });
          }
        }
      }
      return marks;
    },
    [view, floor, marked, yDomain, domain, space, fromSpace, samples, shown, lines, colors, series],
  );

  const at = (index: number) => series[index] ?? NO_SERIES;
  // Where a datum's series sits in `series`, for the samples kept in that order.
  const place = (group: DistributionGroup): number => indexes.get(group.id) ?? -1;
  const under = view === "cdf" ? "under" : "over";
  const shareFor = (index: number, value: number) => {
    const share = shareAtOrUnder(samples[index] ?? [], value);
    return view === "cdf" ? share : 1 - share;
  };
  const describe = (datum: CdfDatum): string => {
    if (datum.kind === "value") {
      return shown
        .map((index, place) =>
          place === 0
            ? `${percent(shareFor(index, datum.value))} of ${noun} ${under} ${valueText(datum.value)} in ${at(index).label}`
            : `${percent(shareFor(index, datum.value))} in ${at(index).label}`,
        )
        .join(", ");
    }
    if (datum.kind === "percentile") {
      return `${datum.series.label} ${percentileName(datum.share)}: ${valueText(quantile(samples[place(datum.series)] ?? [], datum.share))}`;
    }
    return datum.series.label;
  };
  const tooltip = (datum: CdfDatum): ChartTip | null => {
    if (datum.kind === "series") {
      return null;
    }
    if (datum.kind === "value") {
      return {
        label: `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${under} ${valueText(datum.value)}`,
        items: shown.map((index) => ({
          id: at(index).id,
          label: at(index).label,
          value: percent(shareFor(index, datum.value)),
          color: paintCss({ color: colors[index] ?? "gray" }),
        })),
      };
    }
    return {
      label: percentileName(datum.share),
      items: shown.map((index) => ({
        id: at(index).id,
        label: at(index).label,
        value: valueText(quantile(samples[index] ?? [], datum.share)),
        color: paintCss({ color: colors[index] ?? "gray" }),
      })),
    };
  };

  const percentileTable = () =>
    [
      ["", ...LATENCY_PERCENTILES.map(percentileName), "count"].join("\t"),
      ...series.map((each, index) =>
        [
          each.label,
          ...LATENCY_PERCENTILES.map((share) =>
            Number(quantile(samples[index] ?? [], share).toPrecision(6)),
          ),
          samples[index]?.length ?? 0,
        ].join("\t"),
      ),
    ].join("\n");

  const actions = (datum: CdfDatum, chart: ChartMarkZoom): ReadonlyArray<Action> => [
    ...(ownActions?.(datum) ?? []),
    ...builtInActions(datum, chart),
  ];
  const builtInActions = (datum: CdfDatum, chart: ChartMarkZoom): ReadonlyArray<Action> => {
    if (datum.kind === "value") {
      // A decade either side on a log scale, a tenth of the axis on a linear one.
      const center = space(datum.value);
      const reach = scale === "log" ? 1 : (domain[1] - domain[0]) / 10;
      return [
        zoomToAction(
          () =>
            chart.zoomTo({
              x: center - reach,
              w: reach * 2,
              y: yDomain[0],
              h: yDomain[1] - yDomain[0],
            }),
          "Zoom in here",
        ),
        {
          group: "copy",
          label: "Copy these shares",
          icon: CopyIcon,
          copy: describe(datum),
        },
      ];
    }
    if (datum.kind === "percentile") {
      return [
        {
          group: "copy",
          label: `Copy ${percentileName(datum.share)}`,
          icon: CopyIcon,
          copy: String(quantile(samples[place(datum.series)] ?? [], datum.share)),
        },
      ];
    }
    return [];
  };

  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: view === "cdf" ? "Show the tail" : "Show the whole distribution",
      icon: view === "cdf" ? ChartLineUpIcon : ChartLineIcon,
      onSelect: () => setView(view === "cdf" ? "tail" : "cdf"),
    },
    {
      group: "other",
      label: scale === "log" ? "Use a linear scale" : "Use a log scale",
      icon: RulerIcon,
      onSelect: () => setScale(scale === "log" ? "linear" : "log"),
    },
    {
      group: "other",
      label: marked ? "Hide percentiles" : "Show percentiles",
      icon: ArrowsLeftRightIcon,
      onSelect: () => setMarked(!marked),
    },
    { group: "copy", label: "Copy percentiles", icon: CopyIcon, copy: percentileTable() },
  ];

  // Each curve's share at the value under the pointer, as a dot on it.
  const overlay = (ctx: CanvasRenderingContext2D, t: ChartTransform, theme: ChartTheme) => {
    if (reading === null) {
      return;
    }
    for (const index of shown) {
      const share = shareAtOrUnder(samples[index] ?? [], reading);
      if (view === "tail" && share >= 1) {
        continue;
      }
      ctx.beginPath();
      ctx.arc(t.x(space(reading)), t.y(cdfY(share, view, floor)), DOT_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = theme.paint({ color: colors[index] ?? "gray" });
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = theme.paint("panel");
      ctx.stroke();
    }
  };

  const summary = useMemo(() => {
    const words = series.map((each, index) => {
      const sorted = samples[index] ?? new Float64Array();
      return `${each.label}: ${LATENCY_PERCENTILES.filter(
        (share) => sorted.length * (1 - share) >= 1,
      )
        .map((share) => `${percentileName(share)} ${valueText(quantile(sorted, share))}`)
        .join(", ")}`;
    });
    return `Share of ${noun} at or under each value, for ${series.length} series. ${words.join(". ")}.`;
  }, [series, samples, noun, valueText]);

  const yAxis =
    view === "cdf"
      ? {
          domain: yDomain,
          spec: { type: "linear" as const, format: percent },
          labels: LEFT,
          grid: true,
        }
      : {
          domain: yDomain,
          spec: { type: "log" as const, format: percent },
          labels: LEFT,
          grid: true,
        };

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <Chart<CdfDatum>
        label={label}
        summary={summary}
        height={height}
        x={{
          domain,
          spec: valueAxisSpec(scale, format, ticks),
          zoom: true,
          labels: BOTTOM,
          grid: true,
        }}
        y={yAxis}
        layout={layout}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={chartActions}
        link={(datum) =>
          datum.kind === "value"
            ? // A reading belongs to this chart alone; another chart's reading at the same value isn't it.
              { kind: "cell", id: `${label}:${datum.id}`, label: describe(datum) }
            : groupLink(datum.series)
        }
        selected={selected}
        initialSelected={initialSelected}
        onSelect={onSelect}
        onHover={(datum) => setReading(datum?.kind === "value" ? datum.value : null)}
        overlay={overlay}
        style={{ cursor: "crosshair" }}
      />
      <ChartLegend
        columns={[...LATENCY_PERCENTILES.map(percentileName), "Count"]}
        items={series.map((each, index) => {
          const sorted = samples[index] ?? new Float64Array();
          return {
            id: each.id,
            label: each.label,
            mark: { kind: "point", color: colors[index] ?? "gray", style: "dot" },
            values: [
              ...LATENCY_PERCENTILES.map((share) =>
                sorted.length * (1 - share) >= 1 ? valueText(quantile(sorted, share)) : "",
              ),
              count(sorted.length),
            ],
          };
        })}
        hidden={hidden}
        onToggle={setHidden}
        onLight={(id) => {
          const group = series.find((each) => each.id === id);
          link.hover(group ? groupLink(group) : null);
        }}
        lit={(id) => linksToGroup(link.hovered, id) || linksToGroup(link.selected, id)}
      />
    </ChartCardOrBare>
  );
}

export type { CdfDatum, CdfView } from "./cdf.ts";
export type { DistributionGroup } from "../distribution/distribution.ts";
