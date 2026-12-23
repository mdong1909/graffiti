import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Text } from "@mantine/core";
import {
  ArrowsLeftRightIcon,
  ChartBarIcon,
  GitDiffIcon,
  ListMagnifyingGlassIcon,
  RulerIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import { logSpace, roundTop } from "../core/axes.ts";
import { useElementWidth } from "../core/canvas.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartMarkZoom, ChartTip } from "../core/Chart.tsx";
import { formatCount, formatPercent } from "../core/format.ts";
import { useChartLink } from "../core/link.tsx";
import type { LinkedThing } from "../core/link.tsx";
import { markId } from "../core/markId.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartBox, ChartMark } from "../core/scene.ts";
import type { ChartTheme } from "../core/theme.ts";
import type { ChartTransform } from "../core/transform.ts";
import { valueExtent } from "../scale.ts";
import {
  HISTOGRAM_PERCENTILES,
  bucketTotals,
  bucketRangeEnds,
  bucketsBetween,
  busiestBucket,
  percentileOf,
  scaledCounts,
} from "./histogram.ts";
import type { BucketRange } from "./histogram.ts";
import { histogramCountIn, histogramLabelRows } from "./histogramLayout.ts";

/** One series' count in each bucket: requests that were answered, turns in one harness. */
export interface HistogramSeries {
  readonly id: string;
  readonly label: string;
  /** Errors are always red. */
  readonly color: ChartColor;
  readonly counts: ReadonlyArray<number>;
}

/** A range of buckets, by the values at their outer edges. */
export interface HistogramRange {
  readonly from: number;
  readonly to: number;
}

/** One bucket, as `onSelect` and `actions` get it. */
export interface HistogramBucket {
  /** `bucket:<index>`, as `selected` takes it. */
  readonly id: string;
  readonly index: number;
  /** The values at the bucket's edges. */
  readonly from: number;
  readonly to: number;
  /** Every shown series' count, added up. */
  readonly count: number;
  /** Each shown series' count, in stacking order. */
  readonly series: ReadonlyArray<{ readonly series: HistogramSeries; readonly count: number }>;
}

export type HistogramProps = ChartCardOrLabel & {
  /** Bucket edges, ascending: one more than each series has counts. */
  edges: ReadonlyArray<number>;
  /** Stacked in this order, the first at the bottom. */
  series: ReadonlyArray<HistogramSeries>;
  /** Another stretch's counts, drawn as a dashed outline at the same total. */
  compare?: { readonly label: string; readonly counts: ReadonlyArray<number> } | undefined;
  /** What one count is: "requests", "turns". */
  noun: string;
  /** Values the log scale marks: 1 ms, 10 ms, 100 ms. */
  ticks: ReadonlyArray<number>;
  /** Writes every value the chart shows: ticks, percentiles, ranges. */
  format: (value: number) => string;
  /** Where a bucket's menu shows its requests or turns. */
  showHref?: ((range: HistogramRange) => string) | undefined;
  height?: number | undefined;
  /** The card's one visible control, when the main choice needs one. */
  control?: ReactNode | undefined;
  /** A bucket's own items, before the chart's. */
  actions?: ((bucket: HistogramBucket) => ReadonlyArray<Action>) | undefined;
  /**
   * The selected bucket's id, when the caller keeps it; the chart keeps its own otherwise. A range
   * of buckets stays the chart's own, and selecting one hands back null.
   */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((bucket: HistogramBucket | null) => void) | undefined;
};

/** Room for the counts left of the plot, the values under it, and each row of percentile labels over it. */
const LEFT = 44;
const BOTTOM = 22;
const LABEL_ROW = 11;
const LABEL_WIDTH = 74;

const bucketId = (index: number) => `bucket:${index}`;

/** The bucket a `bucket:<index>` id names, or null for any other id. */
function bucketIndex(id: string): number | null {
  const index = Number(id.slice("bucket:".length));
  return id.startsWith("bucket:") && Number.isInteger(index) && index >= 0 ? index : null;
}

/** A percentile label centered on its line, or ending or starting there by an edge, so it stays whole. */
function labelAlign(px: number, width: number): CanvasTextAlign {
  if (px > width - 60) {
    return "right";
  }
  return px < 40 ? "left" : "center";
}

/**
 * How a set of durations or sizes spreads, in buckets on a log scale: series stacked with errors in
 * red, p50, p90, and p99 marked, and another stretch drawn as an outline to compare. A click, a drag,
 * or Shift and the arrow keys select a range of buckets; Enter or a bucket's menu zooms to the range
 * it's in, the menu shows what's in it, and the chart's menu switches to a linear scale.
 */
export function Histogram({
  edges,
  series,
  compare,
  noun,
  ticks,
  format,
  showHref,
  height = 220,
  control,
  actions: bucketActions,
  selected,
  initialSelected,
  onSelect,
  ...props
}: HistogramProps): ReactElement {
  const named = resolveChartCard(props, { icon: ChartBarIcon, color: "teal" });
  const [box, width] = useElementWidth<HTMLDivElement>();
  const { region } = useTimeClock();
  const countText = (value: number) => formatCount(value, region);
  const percent = (part: number, whole: number) => formatPercent(part / Math.max(1, whole), region);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [log, setLog] = useState(true);
  const [comparing, setComparing] = useState(compare !== undefined);
  const [percentiles, setPercentiles] = useState(true);
  const [own, setOwn] = useState<BucketRange | null>(() => {
    const index = initialSelected ? bucketIndex(initialSelected) : null;
    return index === null ? null : { anchor: index, end: index };
  });
  const link = useChartLink();

  const buckets = edges.length - 1;
  // A caller's selected bucket wins over the chart's own; a range is always the chart's.
  const controlled = selected ? bucketIndex(selected) : null;
  const selection =
    selected === undefined
      ? own
      : controlled !== null
        ? { anchor: controlled, end: controlled }
        : own && own.anchor !== own.end
          ? own
          : null;
  const shown = useMemo(() => series.filter((each) => !hidden.has(each.id)), [series, hidden]);
  const totals = useMemo(() => bucketTotals(shown, buckets), [shown, buckets]);
  const sum = totals.reduce((a, b) => a + b, 0);
  const bucketAt = useCallback(
    (index: number): HistogramBucket => ({
      id: bucketId(index),
      index,
      from: edges[index] ?? 0,
      to: edges[index + 1] ?? 0,
      count: totals[index] ?? 0,
      series: shown.map((each) => ({ series: each, count: each.counts[index] ?? 0 })),
    }),
    [edges, totals, shown],
  );
  const outline = useMemo(
    () => (compare && comparing ? scaledCounts(compare.counts, sum) : null),
    [compare, comparing, sum],
  );
  // A round number up, so the axis reads 15K rather than 14.9K.
  const peak = roundTop(Math.max(1, valueExtent(totals)[1], valueExtent(outline ?? [])[1]), 5);
  const toData = useCallback((value: number) => (log ? logSpace(value) : value), [log]);
  const low = toData(edges[0] ?? 1);
  const high = toData(edges.at(-1) ?? 10);

  // Percentile labels take the first row where they don't touch another, so they never overlap.
  const plotWidth = Math.max(1, width - LEFT);
  const marks = useMemo(() => {
    if (!percentiles) {
      return [];
    }
    const values = HISTOGRAM_PERCENTILES.map((each) => percentileOf(edges, totals, each.share));
    const rows = histogramLabelRows(
      values.map((value) => ((toData(value) - low) / (high - low || 1)) * plotWidth),
      LABEL_WIDTH,
    );
    return HISTOGRAM_PERCENTILES.map((each, index) => ({
      label: each.label,
      value: values[index] ?? 0,
      row: rows[index] ?? 0,
    }));
  }, [percentiles, edges, totals, toData, low, high, plotWidth]);
  const top = 14 + Math.max(1, valueExtent(marks, (mark) => mark.row + 1)[1]) * LABEL_ROW;
  const plotHeight = height - BOTTOM;
  // The y axis runs past the peak into the room the percentile labels take.
  const yTop = (peak * plotHeight) / Math.max(1, plotHeight - top);

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<HistogramBucket>> => {
      const result: Array<ChartMark<HistogramBucket>> = [];
      const atPixel = (py: number) => yTop * (1 - py / Math.max(1, frame.height));
      for (let index = 0; index < buckets; index += 1) {
        const x = toData(edges[index] ?? 1);
        const w = toData(edges[index + 1] ?? 1) - x;
        let base = 0;
        for (const each of shown) {
          const count = each.counts[index] ?? 0;
          if (count > 0) {
            result.push({
              kind: "rect",
              x,
              w,
              y: base,
              h: count,
              inset: 0.5,
              fill: { color: each.color, part: "fill" },
              stroke: { color: each.color, part: "edge" },
              lineWidth: 0.75,
            });
          }
          base += count;
        }
        const scaled = outline?.[index];
        if (scaled !== undefined) {
          result.push({
            kind: "path",
            points: [
              [x, scaled],
              [x + w, scaled],
            ],
            stroke: "text",
            lineWidth: 1.5,
            dash: [4, 3],
            layer: "front",
          });
        }
      }
      for (const mark of marks) {
        const x = toData(mark.value);
        result.push(
          {
            kind: "path",
            points: [
              [x, atPixel(top - 4)],
              [x, 0],
            ],
            stroke: "text",
            lineWidth: 1,
            dash: [2, 3],
            layer: "front",
          },
          {
            kind: "text",
            x,
            y: atPixel(8 + mark.row * LABEL_ROW),
            text: `${mark.label} ${format(mark.value)}`,
            align: labelAlign(((x - low) / (high - low || 1)) * frame.width, frame.width),
            weight: 600,
            fill: "text",
            layer: "front",
          },
        );
      }
      // A column a bucket, the busiest first so the keys start there.
      const busiest = busiestBucket(totals);
      const order = [
        busiest,
        ...Array.from({ length: buckets }, (_, index) => index).filter(
          (index) => index !== busiest,
        ),
      ];
      for (const index of order) {
        const x = toData(edges[index] ?? 1);
        result.push({
          kind: "rect",
          id: bucketId(index),
          datum: bucketAt(index),
          x,
          w: toData(edges[index + 1] ?? 1) - x,
          y: 0,
          h: peak,
          fades: false,
          layer: "front",
        });
      }
      return result;
    },
    [
      buckets,
      toData,
      edges,
      shown,
      outline,
      marks,
      yTop,
      top,
      format,
      low,
      high,
      totals,
      peak,
      bucketAt,
    ],
  );

  const range = (first: number, last = first) =>
    `${format(edges[first] ?? 0)} to ${format(edges[last + 1] ?? 0)}`;
  // A bucket's menu acts on the selection when the bucket is in it, and on the bucket alone otherwise.
  const rangeAt = (index: number): BucketRange => {
    if (selection) {
      const [first, last] = bucketRangeEnds(selection);
      if (index >= first && index <= last) {
        return selection;
      }
    }
    return { anchor: index, end: index };
  };
  const selectionWords = (picked: BucketRange) =>
    `${range(...bucketRangeEnds(picked))} selected, ${percent(histogramCountIn(totals, picked), sum)} of ${noun}`;
  // A bucket links by the values it holds, so it matches the same values in another histogram of
  // the same noun and nothing else; a range links under its own id, naming each bucket in it.
  const valuesId = (first: number, last: number) =>
    markId(noun, edges[first] ?? 0, edges[last + 1] ?? 0);
  const linked = (first: number, last = first): LinkedThing => ({
    kind: "cell",
    id: valuesId(first, last),
    label: range(first, last),
    refs:
      first === last
        ? undefined
        : Array.from({ length: last - first + 1 }, (_, index) =>
            valuesId(first + index, first + index),
          ),
  });
  // The chart tells other charts about one bucket it selects; a range is the histogram's to tell.
  const choose = (picked: BucketRange | null) => {
    setOwn(picked);
    onSelect?.(picked && picked.anchor === picked.end ? bucketAt(picked.anchor) : null);
    link.select(picked ? linked(...bucketRangeEnds(picked)) : null);
    return picked ? selectionWords(picked) : undefined;
  };
  const extentOf = (picked: BucketRange): ChartBox => {
    const [first, last] = bucketRangeEnds(picked);
    const from = toData(edges[first] ?? 1);
    return { x: from, w: toData(edges[last + 1] ?? 1) - from, y: 0, h: peak };
  };
  const tooltip = (bucket: HistogramBucket): ChartTip => {
    const items: Array<ChartTooltipItem> = shown.map((each) => ({
      id: each.id,
      label: each.label,
      value: countText(each.counts[bucket.index] ?? 0),
      color: paintCss({ color: each.color }),
    }));
    items.push({
      id: "share",
      label: `Share of ${noun}`,
      value: percent(totals[bucket.index] ?? 0, sum),
    });
    if (compare && comparing) {
      const total = compare.counts.reduce((a, b) => a + b, 0);
      items.push({
        id: "compare",
        label: compare.label,
        value: percent(compare.counts[bucket.index] ?? 0, total),
      });
    }
    return { label: range(bucket.index), items };
  };
  const describe = (bucket: HistogramBucket) =>
    `${range(bucket.index)}: ${countText(totals[bucket.index] ?? 0)} ${noun}, ${percent(totals[bucket.index] ?? 0, sum)}`;

  const actions = (bucket: HistogramBucket, chart: ChartMarkZoom): ReadonlyArray<Action> => {
    const picked = rangeAt(bucket.index);
    const [first, last] = bucketRangeEnds(picked);
    return [
      ...(bucketActions?.(bucket) ?? []),
      zoomToAction(() => chart.zoomTo(extentOf(picked)), "Zoom to this range"),
      ...(showHref
        ? [
            {
              group: "open" as const,
              label: `Show these ${noun}`,
              icon: ListMagnifyingGlassIcon,
              href: showHref({ from: edges[first] ?? 0, to: edges[last + 1] ?? 0 }),
            },
          ]
        : []),
      copyAction("count", String(Math.round(histogramCountIn(totals, picked)))),
    ];
  };

  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: log ? "Linear scale" : "Log scale",
      icon: RulerIcon,
      onSelect: () => setLog(!log),
    },
    ...(compare
      ? [
          {
            group: "other" as const,
            label: comparing ? "Stop comparing" : `Compare with ${compare.label.toLowerCase()}`,
            icon: GitDiffIcon,
            onSelect: () => setComparing(!comparing),
          },
        ]
      : []),
    {
      group: "other",
      label: percentiles ? "Hide percentiles" : "Show percentiles",
      icon: ArrowsLeftRightIcon,
      onSelect: () => setPercentiles(!percentiles),
    },
  ];

  // The selected buckets are washed across the plot, as a time chart's selection is.
  const overlay = (ctx: CanvasRenderingContext2D, transform: ChartTransform, theme: ChartTheme) => {
    if (!selection) {
      return;
    }
    const [first, last] = bucketRangeEnds(selection);
    const a = transform.x(toData(edges[first] ?? 1));
    const b = transform.x(toData(edges[last + 1] ?? 1));
    ctx.fillStyle = theme.paint("selection");
    ctx.fillRect(a, transform.y(peak), b - a, transform.y(0) - transform.y(peak));
  };

  const values = marks.map((mark) => `${mark.label} ${format(mark.value)}`).join(", ");
  const busiest = busiestBucket(totals);
  const summary = `${countText(sum)} ${noun} from ${format(edges[0] ?? 0)} to ${format(
    edges.at(-1) ?? 0,
  )}${values ? `; ${values}` : ""}. Most are ${range(busiest)}, ${percent(totals[busiest] ?? 0, sum)}.`;

  return (
    <ChartCardOrBare card={named.card} end={control} actions={chartActions}>
      <Group gap={14} wrap="wrap">
        <ChartLegend
          align="start"
          items={series.map((each) => ({
            id: each.id,
            label: each.label,
            color: paintCss({ color: each.color }),
          }))}
          hidden={hidden}
          onToggle={setHidden}
        />
        {compare && comparing ? (
          <ChartLegend
            align="start"
            items={[
              {
                id: "compare",
                label: compare.label,
                mark: { kind: "line", paint: "text", dashed: true },
              },
            ]}
          />
        ) : null}
      </Group>
      <div ref={box}>
        {width > 0 ? (
          <Chart<HistogramBucket>
            label={named.label}
            summary={summary}
            width={width}
            height={height}
            x={{
              domain: [low, high],
              spec: log ? { type: "log", ticks, format } : { type: "linear", format },
              zoom: true,
              labels: BOTTOM,
              grid: true,
            }}
            y={{
              domain: [0, yTop],
              spec: { type: "linear", format: countText },
              labels: LEFT,
              grid: true,
            }}
            layout={layout}
            describe={describe}
            tooltip={tooltip}
            actions={actions}
            chartActions={chartActions}
            link={(bucket) => linked(bucket.index)}
            // One bucket selected is the chart's selection; a range is the histogram's own.
            selected={
              selection && selection.anchor === selection.end ? bucketId(selection.anchor) : null
            }
            onSelect={(bucket) => {
              setOwn(bucket ? { anchor: bucket.index, end: bucket.index } : null);
              onSelect?.(bucket);
            }}
            drag="region"
            onRegion={(box) =>
              choose(box ? bucketsBetween(edges.map(toData), box.x, box.x + box.w) : null)
            }
            // Enter selects the bucket first; on a bucket inside the selection, the whole range
            // stays selected and the chart zooms to it.
            onActivate={(bucket, chart) => {
              const picked = rangeAt(bucket.index);
              choose(picked);
              chart.zoomTo(extentOf(picked));
            }}
            onExtend={(from, to) =>
              choose({ anchor: selection?.anchor ?? from.index, end: to.index })
            }
            navigate={(bucket, direction) => {
              if (direction === "up" || direction === "down") {
                return null;
              }
              const next = bucket.index + (direction === "left" ? -1 : 1);
              return next >= 0 && next < buckets ? bucketId(next) : null;
            }}
            overlay={overlay}
          />
        ) : (
          <div style={{ height }} />
        )}
      </div>
      {selection ? (
        <Text fz="xs">
          {range(...bucketRangeEnds(selection))}:{" "}
          <b>{percent(histogramCountIn(totals, selection), sum)}</b> of {noun},{" "}
          {countText(histogramCountIn(totals, selection))}
        </Text>
      ) : null}
    </ChartCardOrBare>
  );
}
