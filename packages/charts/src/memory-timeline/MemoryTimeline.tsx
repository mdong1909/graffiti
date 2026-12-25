import { numberFormats } from "@graffiti/shared/format/format.js";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { hourLabel } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Text } from "@mantine/core";
import { ChartLineUpIcon, MemoryIcon, TrashIcon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import { VALUE_TICK_GAP, linearTicks } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { formatBytes, formatElapsed, formatPercent } from "../core/format.ts";
import { crosshairMark } from "../core/internal/crosshair.ts";
import { drawCursorDots } from "../core/internal/cursorDots.ts";
import { chartFont, drawInsideText } from "../core/internal/draw.ts";
import { paintCss } from "../core/paint.ts";
import { useSameTop } from "../core/sameScale.tsx";
import type { ChartMark } from "../core/scene.ts";
import type { TimeClock, TimeRange } from "../core/time.tsx";
import { useScopedTimeView } from "../core/time.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import { stackBands } from "../internal/stack.ts";
import { MEGABYTE, allocationRates, gcRadius, heapTotal, summarizeGcs } from "./memory.ts";
import type { GcEvent, HeapSample, HeapSpace } from "./memory.ts";

export type { GcEvent, HeapSample, HeapSpace } from "./memory.ts";

/**
 * What someone points at, selects, or opens a menu on: a sample of the heap, or one of the caller's
 * collections. Each `id` is what `selected` takes: `sample:<index>` or `gc:<id>`.
 */
export type MemoryTimelineDatum =
  | {
      readonly kind: "sample";
      readonly id: string;
      readonly index: number;
      readonly sample: HeapSample;
    }
  | { readonly kind: "gc"; readonly id: string; readonly gc: GcEvent };

export type MemoryTimelineProps = ChartCardOrLabel & {
  /** The heap's spaces, stacked first at the bottom; one space draws the heap as a single area. */
  spaces: ReadonlyArray<HeapSpace>;
  samples: ReadonlyArray<HeapSample>;
  gcs: ReadonlyArray<GcEvent>;
  /** The span of time shown. */
  range: TimeRange;
  /** A wall clock, or time since the process started (measured from `range.from`). */
  clock?: TimeClock | undefined;
  /** The heap's limit in bytes, drawn as a line. */
  limit?: number | undefined;
  /** Opens with the allocation rate under the collections; its menu toggles it. */
  allocation?: boolean | undefined;
  /** The time axis under the plot; leave it out under a `TimeAxis` shared with other charts. */
  axis?: boolean | undefined;
  /** A sample's or a collection's own items, before the chart's. */
  actions?: ((datum: MemoryTimelineDatum) => ReadonlyArray<Action>) | undefined;
  /** The selected mark's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: MemoryTimelineDatum | null) => void) | undefined;
};

type MemoryDatum = MemoryTimelineDatum;

const HEAP = 168;
const GC_LANE = 30;
const ALLOCATION = 56;
const AXIS = 20;
/** The heap's area stops short of the top, so its highest point isn't cut. */
const HEADROOM = 8;

const MINOR: ToolColor = "cyan";
const MAJOR: ToolColor = "orange";

/**
 * The heap over time as an area, stacked by space (young, old, code), with every garbage
 * collection marked in a lane under it: a ring for a minor one, a filled dot for a major one,
 * each as wide as its pause. The allocation rate, what the heap grew by plus what collections
 * freed, can run in a strip under the collections. Hover anywhere for the moment's numbers, or a
 * collection for what it paused and freed. It shares the `TimeSync` around it, or keeps its own.
 */
export function MemoryTimeline(props: MemoryTimelineProps): ReactElement {
  return (
    <TimeScope full={props.range} clock={props.clock ?? "wall"}>
      <MemoryTimelineCard {...props} />
    </TimeScope>
  );
}

function MemoryTimelineCard({
  spaces,
  samples,
  gcs,
  range,
  clock = "wall",
  limit,
  allocation: initialAllocation = false,
  axis = true,
  actions: datumActions,
  selected,
  initialSelected,
  onSelect,
  ...props
}: MemoryTimelineProps): ReactElement {
  const named = resolveChartCard(props, { icon: MemoryIcon, color: "teal" });
  const reader = useTimeClock();
  const numbers = numberFormats(reader.region);
  const sync = useScopedTimeView();
  const [showAllocation, setShowAllocation] = useState(initialAllocation);
  const [majorOnly, setMajorOnly] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const bands = useMemo(
    () =>
      stackBands(
        spaces.map((space) => ({
          id: space.id,
          values: samples.map((sample) => sample.used[space.id] ?? 0),
        })),
        "stacked",
      ),
    [samples, spaces],
  );
  const totals = useMemo(() => samples.map((each) => heapTotal(each, spaces)), [samples, spaces]);
  const rates = useMemo(() => allocationRates(samples, spaces, gcs), [samples, spaces, gcs]);
  const summary = useMemo(() => summarizeGcs(gcs), [gcs]);
  const shownGcs = useMemo(
    () => (majorOnly ? gcs.filter((gc) => gc.kind === "major") : gcs),
    [gcs, majorOnly],
  );
  const peak = totals.reduce((most, value) => Math.max(most, value), 0);
  const top = useSameTop(Math.max(peak, limit ?? 0) / MEGABYTE);
  // In megabytes, so they step by round sizes; the zero tick goes unlabeled under the lanes.
  const ticks = useMemo(
    () => linearTicks([0, top], HEAP - HEADROOM, VALUE_TICK_GAP).filter((tick) => tick > 0),
    [top],
  );
  const fastest = rates.reduce<number>((most, rate) => Math.max(most, rate ?? 0), 0);
  const allocationHeight = showAllocation ? ALLOCATION : 0;
  const plot = HEAP + GC_LANE + allocationHeight;
  const heapBase = allocationHeight + GC_LANE;
  const yOf = useCallback(
    (bytes: number) => heapBase + (bytes / MEGABYTE / Math.max(top, 1e-9)) * (HEAP - HEADROOM),
    [heapBase, top],
  );
  const laneMiddle = allocationHeight + GC_LANE / 2;
  const rateY = useCallback(
    (rate: number) => 4 + (rate / Math.max(fastest, 1e-9)) * (ALLOCATION - 10),
    [fastest],
  );
  const timeLabel = (at: number) =>
    clock === "elapsed" ? formatElapsed(at - range.from) : hourLabel(at, reader);

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<MemoryDatum>> => {
      const marks: Array<ChartMark<MemoryDatum>> = [];
      for (const tick of ticks) {
        marks.push({
          kind: "rule",
          axis: "y",
          at: yOf(tick * MEGABYTE),
          stroke: "grid",
          layer: "back",
        });
      }
      marks.push({ kind: "rule", axis: "y", at: heapBase, stroke: "grid", layer: "back" });
      if (allocationHeight > 0) {
        marks.push({
          kind: "rule",
          axis: "y",
          at: allocationHeight,
          stroke: "grid",
          layer: "back",
        });
      }
      // The pointer and the keys read every space at any moment.
      marks.push(
        crosshairMark<MemoryDatum>({
          steps: samples.map((sample, index) => ({
            at: sample.at,
            id: `sample:${index}`,
            datum: { kind: "sample", id: `sample:${index}`, index, sample },
          })),
          y: [heapBase, frame.height],
        }),
      );
      // The first space draws last, on top, so its line is never covered.
      for (const space of [...spaces].reverse()) {
        const band = bands.get(space.id) ?? [];
        const tops = band.map(([, value], at) => [samples[at]?.at ?? 0, yOf(value)] as const);
        const floors = band.map(([value], at) => [samples[at]?.at ?? 0, yOf(value)] as const);
        marks.push({
          kind: "path",
          points: tops,
          close: { along: floors },
          fill: { color: space.color, part: "fill" },
          stroke: { color: space.color },
          lineWidth: 1.25,
          fades: false,
        });
      }
      if (limit !== undefined) {
        marks.push({
          kind: "rule",
          axis: "y",
          at: yOf(limit),
          stroke: "error",
          dash: [4, 3],
          label: `Limit ${formatBytes(limit)}`,
          fill: "error",
          layer: "front",
        });
      }
      for (const gc of shownGcs) {
        const major = gc.kind === "major";
        marks.push({
          kind: "point",
          id: `gc:${gc.id}`,
          datum: { kind: "gc", id: `gc:${gc.id}`, gc },
          x: gc.at,
          y: laneMiddle,
          r: gcRadius(gc),
          shape: major ? "dot" : "ring",
          fill: { color: major ? MAJOR : MINOR, part: major ? "solid" : "fill" },
          stroke: { color: major ? MAJOR : MINOR },
          lineWidth: 1.5,
        });
      }
      if (allocationHeight > 0) {
        const points = samples.flatMap((sample, at) => {
          const rate = rates[at];
          return rate === null || rate === undefined ? [] : [[sample.at, rateY(rate)] as const];
        });
        marks.push({
          kind: "path",
          points,
          close: { baseline: 4 },
          curve: "monotone",
          fill: { color: "grape", part: "fill" },
          stroke: { color: "grape" },
          lineWidth: 1.25,
          fades: false,
        });
      }
      return marks;
    },
    [
      ticks,
      yOf,
      heapBase,
      allocationHeight,
      samples,
      spaces,
      bands,
      limit,
      shownGcs,
      laneMiddle,
      rates,
      rateY,
    ],
  );

  const tooltip = (datum: MemoryDatum): ChartTip => {
    if (datum.kind === "gc") {
      const { gc } = datum;
      return {
        label: gc.kind === "major" ? "Major collection" : "Minor collection",
        items: [
          {
            id: "pause",
            label: "Paused",
            value: formatElapsed(gc.pause),
            color: paintCss({ color: gc.kind === "major" ? MAJOR : MINOR }),
          },
          ...(gc.freed !== undefined
            ? [{ id: "freed", label: "Freed", value: formatBytes(gc.freed) }]
            : []),
          ...(gc.reason ? [{ id: "reason", label: "Why", value: gc.reason }] : []),
          { id: "at", label: "At", value: timeLabel(gc.at) },
        ],
      };
    }
    const sample = samples[datum.index];
    const rate = rates[datum.index];
    return {
      label: sample ? timeLabel(sample.at) : "",
      items: [
        ...spaces.map((space) => ({
          id: space.id,
          label: space.label,
          value: formatBytes(sample?.used[space.id] ?? 0),
          color: paintCss({ color: space.color }),
        })),
        {
          id: "total",
          label: "Heap used",
          value: `${formatBytes(totals[datum.index] ?? 0)}${limit ? `, ${formatPercent((totals[datum.index] ?? 0) / limit, reader.region)} of the limit` : ""}`,
        },
        ...(rate !== null && rate !== undefined
          ? [{ id: "rate", label: "Allocating", value: `${formatBytes(rate)}/s` }]
          : []),
      ],
    };
  };

  const describe = (datum: MemoryDatum) => {
    if (datum.kind === "gc") {
      const { gc } = datum;
      return `${gc.kind === "major" ? "Major" : "Minor"} collection at ${timeLabel(gc.at)}, paused ${formatElapsed(gc.pause)}${gc.freed !== undefined ? `, freed ${formatBytes(gc.freed)}` : ""}.`;
    }
    const sample = samples[datum.index];
    return `${sample ? timeLabel(sample.at) : ""}: ${formatBytes(totals[datum.index] ?? 0)} used, ${spaces.map((space) => `${space.label} ${formatBytes(sample?.used[space.id] ?? 0)}`).join(", ")}.`;
  };

  const menu = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: showAllocation ? "Hide the allocation rate" : "Show the allocation rate",
      icon: ChartLineUpIcon,
      onSelect: () => setShowAllocation(!showAllocation),
    },
    {
      group: "other",
      label: majorOnly ? "Show every collection" : "Show only major collections",
      icon: TrashIcon,
      onSelect: () => setMajorOnly(!majorOnly),
    },
  ];

  const actions = (datum: MemoryDatum, chart: { zoomTo: () => void }): ReadonlyArray<Action> => [
    ...(datumActions?.(datum) ?? []),
    ...ownActions(datum, chart),
  ];
  const ownActions = (datum: MemoryDatum, chart: { zoomTo: () => void }): ReadonlyArray<Action> => {
    if (datum.kind === "gc") {
      const { gc } = datum;
      return [
        zoomToAction(() => {
          const half = Math.max(gc.pause * 20, (range.to - range.from) / 200);
          sync.setView({ from: gc.at - half, to: gc.at + half });
        }),
        copyAction("time", timeLabel(gc.at)),
      ];
    }
    const sample = samples[datum.index];
    return [
      zoomToAction(() => chart.zoomTo()),
      copyAction("heap used", formatBytes(totals[datum.index] ?? 0)),
      ...(sample ? [copyAction("time", timeLabel(sample.at))] : []),
    ];
  };

  const peakAt = totals.indexOf(peak);
  const latest = totals.at(-1) ?? 0;
  const chartSummary = `Heap from ${formatBytes(totals[0] ?? 0)} to ${formatBytes(latest)}, highest ${formatBytes(peak)} at ${timeLabel(samples[peakAt]?.at ?? range.from)}${limit ? ` of a ${formatBytes(limit)} limit` : ""}. ${numbers.count(gcs.length, "collection")}: ${summary.minor} minor, ${summary.major} major${summary.longest ? `; the longest paused ${formatElapsed(summary.longest.pause)} at ${timeLabel(summary.longest.at)}` : ""}.`;

  return (
    <ChartCardOrBare
      card={named.card}
      end={
        <Text fz="xs" fw={600} style={{ fontVariantNumeric: "tabular-nums" }}>
          {formatBytes(latest)}
        </Text>
      }
      actions={menu}
    >
      <Group gap={16} wrap="wrap">
        <ChartLegend
          align="start"
          items={[
            ...spaces.map((space) => ({
              id: space.id,
              label: space.label,
              mark: { kind: "bar", color: space.color } as const,
            })),
            {
              id: "minor",
              label: "Minor collections",
              value: numbers.number(summary.minor),
              mark: { kind: "point", color: MINOR, style: "ring" } as const,
            },
            {
              id: "major",
              label: "Major collections",
              value: numbers.number(summary.major),
              mark: { kind: "point", color: MAJOR, style: "dot" } as const,
            },
          ]}
        />
        <Text fz="xs" c="dimmed">
          Paused {formatElapsed(summary.paused)} in all
        </Text>
      </Group>
      <Chart<MemoryDatum>
        label={`${named.label}, memory timeline`}
        summary={chartSummary}
        height={plot + (axis ? AXIS : 0)}
        x={{
          domain: [range.from, range.to],
          spec: { type: "time", clock, origin: range.from },
          zoom: true,
          labels: axis ? AXIS : 0,
          grid: true,
        }}
        y={{ domain: [0, plot] }}
        layout={layout}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={menu}
        selected={selected}
        initialSelected={initialSelected}
        onSelect={onSelect}
        onHover={(datum) => setHovered(datum?.kind === "sample" ? datum.index : null)}
        overlay={(ctx, transform, theme) => {
          const at = hovered ?? -1;
          const sample = samples[at];
          if (sample) {
            const x = transform.x(sample.at);
            drawCursorDots(
              ctx,
              theme,
              spaces.flatMap((space) => {
                const value = bands.get(space.id)?.[at]?.[1];
                return value === undefined
                  ? []
                  : [{ x, y: transform.y(yOf(value)), paint: { color: space.color } }];
              }),
            );
          }
          // The heap's sizes and the lanes' names along the left, over the marks.
          ctx.font = chartFont(theme);
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          const words: Array<readonly [string, number]> = [
            ...ticks.map(
              (tick) =>
                [formatBytes(tick * MEGABYTE), transform.y(yOf(tick * MEGABYTE)) - 4] as const,
            ),
            ["Collections", transform.y(laneMiddle) - GC_LANE / 2 + 12],
            ...(allocationHeight > 0
              ? [
                  [
                    `Allocating, up to ${formatBytes(fastest)}/s`,
                    transform.y(allocationHeight) + 12,
                  ] as const,
                ]
              : []),
          ];
          for (const [text, y] of words) {
            drawInsideText(ctx, theme, text, 2, y, "axis", "panel");
          }
          ctx.textBaseline = "middle";
        }}
      />
    </ChartCardOrBare>
  );
}
