import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Stack, Text } from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  ArrowLineLeftIcon,
  ArrowLineRightIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowsLeftRightIcon,
  CopyIcon,
  FadersHorizontalIcon,
  FunnelSimpleXIcon,
  GaugeIcon,
  PaletteIcon,
  ShareNetworkIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { colorByAction, copyAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { formatCount } from "../core/format.ts";
import { useElementWidth } from "../core/internal/canvas.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import type { ChartTheme } from "../core/internal/theme.ts";
import type { ChartTransform } from "../core/internal/transform.ts";
import { heatStep, paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import {
  brushedAxis,
  colorAmount,
  keptRuns,
  moveSweepAxis,
  sweepColumns,
  sweepScale,
  sweepTicks,
} from "./parallelCoordinates.ts";
import type {
  SweepAxis,
  SweepAxisMove,
  SweepBrush,
  SweepRun,
  SweepScale,
} from "./parallelCoordinates.ts";

export type { SweepAxis, SweepBrush, SweepRun } from "./parallelCoordinates.ts";

/** What a mark is: an axis, or a run's line. */
type SweepDatum<R extends SweepRun> =
  | { readonly kind: "axis"; readonly axis: SweepAxis }
  | { readonly kind: "run"; readonly run: R; readonly index: number };

/** The narrowest an axis' column gets before the chart scrolls sideways. */
const MIN_COLUMN = 92;
/** Pixels each side of an axis that point at it rather than at the lines. */
const AXIS_REACH = 6;
const TOP = 1.2;
const BOTTOM = -0.1;
const HEAT_FLOOR = 0.12;

export type ParallelCoordinatesProps<R extends SweepRun> = ChartCardOrLabel & {
  /** The axes in their first order: parameters, then results, reads best. */
  axes: ReadonlyArray<SweepAxis>;
  runs: ReadonlyArray<R>;
  /** The axis lines are colored by at first; the last result by default. */
  initialColorBy?: string | undefined;
  /** A run's name in tips and menus: its ID by default. */
  runLabel?: ((run: R) => string) | undefined;
  /** A run's own actions for its menu: open its logs, rerun it. */
  actions?: ((run: R) => ReadonlyArray<Action>) | undefined;
  /** The selected run's id, whose values show under the chart, when you keep it. */
  selected?: string | null | undefined;
  /** The run selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((run: R | null) => void) | undefined;
  height?: number | undefined;
};

/**
 * A parameter sweep as parallel coordinates: an axis per parameter and per result, and a line per
 * run through its values. Dragging along an axis keeps only the runs inside the range, on as many
 * axes as needed; lines are colored by a chosen result, best strongest; an axis' menu moves it.
 * The lines are drawn on the canvas' overlay from columns of numbers, so filtering and recoloring
 * never lay the chart out again, and thousands of runs stay smooth.
 */
export function ParallelCoordinates<R extends SweepRun>({
  axes,
  runs,
  initialColorBy,
  runLabel = (run) => run.id,
  actions,
  selected: selectedProp,
  initialSelected,
  onSelect,
  height = 340,
  ...named
}: ParallelCoordinatesProps<R>): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: ShareNetworkIcon, color: "violet" });
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const firstOrder = useMemo(() => axes.map((axis) => axis.id), [axes]);
  const [order, setOrder] = useState<ReadonlyArray<string>>(firstOrder);
  const lastResult = [...axes].reverse().find((axis) => axis.kind === "result") ?? axes.at(-1);
  const [colorBy, setColorBy] = useState(initialColorBy ?? lastResult?.id ?? "");
  const [brushes, setBrushes] = useState<ReadonlyMap<string, SweepBrush>>(new Map());
  const [selectedId, setSelectedId] = useChartSelection(selectedProp, initialSelected);
  // The run under the pointer, kept or not, and the one lit for it, which is kept.
  const [pointedId, setPointedId] = useState<string | null>(null);

  const [box, measured] = useElementWidth<HTMLDivElement>();

  // An order kept across new axes: known ones where they were, new ones at the end.
  const shownOrder = useMemo(() => {
    const known = new Set(firstOrder);
    const kept = order.filter((id) => known.has(id));
    return [...kept, ...firstOrder.filter((id) => !kept.includes(id))];
  }, [order, firstOrder]);
  const axisById = useMemo(() => new Map(axes.map((axis) => [axis.id, axis])), [axes]);
  const ordered = useMemo(
    () => shownOrder.flatMap((id) => axisById.get(id) ?? []),
    [shownOrder, axisById],
  );
  const scales = useMemo(
    () => new Map(axes.map((axis) => [axis.id, sweepScale(axis, runs)])),
    [axes, runs],
  );
  const columns = useMemo(() => {
    const list = sweepColumns(
      axes,
      runs,
      axes.map((axis) => scales.get(axis.id) ?? sweepScale(axis, runs)),
    );
    return new Map(axes.map((axis, a) => [axis.id, list[a] ?? new Float32Array()]));
  }, [axes, runs, scales]);
  const kept = useMemo(
    () =>
      keptRuns(
        axes.map((axis) => columns.get(axis.id) ?? new Float32Array()),
        axes,
        brushes,
        runs.length,
      ),
    [axes, columns, brushes, runs.length],
  );
  const keptCount = useMemo(() => kept.reduce((sum, each) => sum + each, 0), [kept]);
  const colorAxis = axisById.get(colorBy) ?? lastResult;
  // Each run's heat step, and the order to draw them in: weakest first, so the best sit on top.
  const { steps, drawOrder } = useMemo(() => {
    const column = colorAxis ? columns.get(colorAxis.id) : undefined;
    const amounts = new Float32Array(runs.length);
    const stepOf = new Uint8Array(runs.length);
    for (let r = 0; r < runs.length; r += 1) {
      const unit = column?.[r] ?? Number.NaN;
      const amount = colorAxis && Number.isFinite(unit) ? colorAmount(colorAxis, unit) : 0;
      amounts[r] = amount;
      stepOf[r] = heatStep(HEAT_FLOOR + (1 - HEAT_FLOOR) * amount);
    }
    const sorted = Array.from({ length: runs.length }, (_, r) => r).sort(
      (a, b) => (amounts[a] ?? 0) - (amounts[b] ?? 0),
    );
    return { steps: stepOf, drawOrder: Int32Array.from(sorted) };
  }, [colorAxis, columns, runs.length]);
  const rank = useMemo(() => {
    const at = new Int32Array(runs.length);
    drawOrder.forEach((r, place) => {
      at[r] = place;
    });
    return at;
  }, [drawOrder, runs.length]);

  const formatOf = (axis: SweepAxis) => (value: number) =>
    axis.categories
      ? (axis.categories[Math.round(value)] ?? "")
      : axis.format
        ? axis.format(value)
        : formatCount(value, clock.region);
  const valueText = (axis: SweepAxis, run: R) => {
    const value = run.values[axis.id];
    return value === undefined ? "none" : formatOf(axis)(value);
  };

  const width = Math.max(measured, ordered.length * MIN_COLUMN);
  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<SweepDatum<R>>> => {
      const marks: Array<ChartMark<SweepDatum<R>>> = [];
      // Each run is a line to point at; the overlay draws it.
      runs.forEach((run, index) => {
        const points: Array<readonly [number, number]> = [];
        ordered.forEach((axis, a) => {
          const unit = columns.get(axis.id)?.[index] ?? Number.NaN;
          if (Number.isFinite(unit)) {
            points.push([a, unit]);
          }
        });
        marks.push({
          kind: "path",
          id: `run:${run.id}`,
          datum: { kind: "run", run, index },
          points,
          lineWidth: 2,
          fades: false,
        });
      });
      const reach = (AXIS_REACH * Math.max(1, ordered.length)) / Math.max(1, frame.width);
      ordered.forEach((axis, a) => {
        marks.push({
          kind: "custom",
          id: `axis:${axis.id}`,
          datum: { kind: "axis", axis },
          box: { x: a - reach, y: 0, w: reach * 2, h: 1 },
          fades: false,
          draw: (ctx, t, theme) => {
            const x = Math.round(t.x(a)) + 0.5;
            ctx.strokeStyle = theme.paint("axis");
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, t.y(0));
            ctx.lineTo(x, t.y(1));
            ctx.stroke();
          },
        });
      });
      return marks;
    },
    [runs, ordered, columns],
  );

  const runIndex = useMemo(() => new Map(runs.map((run, index) => [run.id, index])), [runs]);
  const isKept = (id: string | null): boolean => {
    const index = id === null ? undefined : runIndex.get(id);
    return index !== undefined && kept[index] === 1;
  };
  const hoveredId = isKept(pointedId) ? pointedId : null;
  const selected =
    selectedId !== null && isKept(selectedId) ? runs[runIndex.get(selectedId) ?? -1] : undefined;

  const overlay = (ctx: CanvasRenderingContext2D, t: ChartTransform, theme: ChartTheme) => {
    const xs = ordered.map((_, a) => t.x(a));
    const lists = ordered.map((axis) => columns.get(axis.id) ?? new Float32Array());
    const trace = (r: number) => {
      let started = false;
      for (let a = 0; a < lists.length; a += 1) {
        const unit = lists[a]?.[r] ?? Number.NaN;
        if (!Number.isFinite(unit)) {
          continue;
        }
        const x = xs[a] ?? 0;
        const y = t.y(unit);
        if (started) {
          ctx.lineTo(x, y);
        } else {
          ctx.moveTo(x, y);
          started = true;
        }
      }
    };
    ctx.lineJoin = "round";
    // The chart outlines the run under the pointer; one filtered out stays unlit, so its outline goes.
    const pointed = pointedId === null || hoveredId !== null ? undefined : runIndex.get(pointedId);
    if (pointed !== undefined) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      trace(pointed);
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }
    // Runs filtered out, in one quiet pass behind the rest.
    if (keptCount < runs.length) {
      ctx.beginPath();
      for (let r = 0; r < runs.length; r += 1) {
        if (kept[r] === 0) {
          trace(r);
        }
      }
      ctx.strokeStyle = theme.paint("idle");
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // The kept runs, one pass per heat step, weakest first, fainter the more there are.
    ctx.globalAlpha = Math.min(0.85, Math.max(0.1, 12 / Math.sqrt(Math.max(1, keptCount))));
    ctx.lineWidth = 1.25;
    let step = -1;
    for (const r of drawOrder) {
      if (kept[r] === 0) {
        continue;
      }
      const next = steps[r] ?? 1;
      if (next !== step) {
        if (step !== -1) {
          ctx.stroke();
        }
        step = next;
        ctx.strokeStyle = theme.paint({ heat: step / 8 });
        ctx.beginPath();
      }
      trace(r);
    }
    if (step !== -1) {
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // The hovered and selected runs on top.
    for (const [id, paint, lineWidth] of [
      [selectedId, "focus", 2.5],
      [hoveredId, "cursor-line", 2],
    ] as const) {
      const index = id === null ? undefined : runIndex.get(id);
      if (index !== undefined && kept[index] === 1) {
        ctx.beginPath();
        trace(index);
        ctx.strokeStyle = theme.paint("panel");
        ctx.lineWidth = lineWidth + 2;
        ctx.stroke();
        ctx.strokeStyle = theme.paint(paint);
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }
    // Each brush over its axis.
    ordered.forEach((axis, a) => {
      const brush = brushes.get(axis.id);
      if (!brush) {
        return;
      }
      const top = t.y(Math.max(brush.from, brush.to));
      const bottom = t.y(Math.min(brush.from, brush.to));
      const x = (xs[a] ?? 0) - 7;
      ctx.beginPath();
      ctx.roundRect(x, top, 14, Math.max(2, bottom - top), 3);
      ctx.fillStyle = theme.paint("brush");
      ctx.fill();
      ctx.strokeStyle = theme.paint("focus");
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  };

  const clearBrush = (id: string) =>
    setBrushes((current) => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });
  const onRegion = (region: { x: number; y: number; w: number; h: number } | null) => {
    if (!region) {
      return undefined;
    }
    const a = brushedAxis(region.x, region.x + region.w, ordered.length);
    const axis = a === null ? undefined : ordered[a];
    if (!axis) {
      return undefined;
    }
    const from = Math.max(0, Math.min(1, region.y));
    const to = Math.max(0, Math.min(1, region.y + region.h));
    const next = new Map(brushes).set(axis.id, { from, to });
    setBrushes(next);
    const count = keptRuns(
      axes.map((each) => columns.get(each.id) ?? new Float32Array()),
      axes,
      next,
      runs.length,
    ).reduce((sum, each) => sum + each, 0);
    return `${numbers.number(count)} of ${numbers.count(runs.length, "run")} kept`;
  };

  const moves: ReadonlyArray<{ move: SweepAxisMove; label: string; icon: Icon }> = [
    { move: "left", label: "Left", icon: ArrowLeftIcon },
    { move: "right", label: "Right", icon: ArrowRightIcon },
    { move: "start", label: "To the start", icon: ArrowLineLeftIcon },
    { move: "end", label: "To the end", icon: ArrowLineRightIcon },
  ];
  const axisActions = (axis: SweepAxis): Array<Action> => {
    const at = shownOrder.indexOf(axis.id);
    const possible = moves.filter(
      ({ move }) =>
        !((move === "left" || move === "start") && at === 0) &&
        !((move === "right" || move === "end") && at === shownOrder.length - 1),
    );
    return [
      ...(axis.id === colorBy
        ? []
        : [
            {
              group: "primary" as const,
              label: "Color by this",
              icon: PaletteIcon,
              onSelect: () => setColorBy(axis.id),
            },
          ]),
      ...(possible.length > 0
        ? [
            {
              group: "other" as const,
              label: "Move",
              icon: ArrowsLeftRightIcon,
              choices: possible.map(({ move, label, icon: moveIcon }) => ({
                label,
                icon: moveIcon,
                onSelect: () => setOrder(moveSweepAxis(shownOrder, axis.id, move)),
              })),
            },
          ]
        : []),
      ...(brushes.has(axis.id)
        ? [
            {
              group: "other" as const,
              label: "Clear this filter",
              icon: FunnelSimpleXIcon,
              onSelect: () => clearBrush(axis.id),
            },
          ]
        : []),
    ];
  };
  const runText = (run: R) =>
    `${runLabel(run)}: ${ordered.map((axis) => `${axis.label} ${valueText(axis, run)}`).join(", ")}`;
  const markActions = (datum: SweepDatum<R>): Array<Action> =>
    datum.kind === "axis"
      ? axisActions(datum.axis)
      : isKept(datum.run.id)
        ? [...(actions?.(datum.run) ?? []), copyAction("run", runText(datum.run))]
        : [];
  const reordered = shownOrder.some((id, index) => id !== firstOrder[index]);
  const chartActions = (): Array<Action> => [
    colorByAction(
      colorBy,
      axes.map((axis) => ({
        value: axis.id,
        label: axis.label,
        icon: axis.kind === "result" ? GaugeIcon : FadersHorizontalIcon,
      })),
      setColorBy,
    ),
    ...(brushes.size > 0
      ? [
          {
            group: "other" as const,
            label: brushes.size === 1 ? "Clear the filter" : "Clear the filters",
            icon: FunnelSimpleXIcon,
            onSelect: () => setBrushes(new Map()),
          },
        ]
      : []),
    ...(reordered
      ? [
          {
            group: "other" as const,
            label: "Put the axes back",
            icon: ArrowCounterClockwiseIcon,
            onSelect: () => setOrder(firstOrder),
          },
        ]
      : []),
    {
      group: "copy",
      label: keptCount < runs.length ? "Copy the kept runs" : "Copy the runs",
      icon: CopyIcon,
      copy: [
        ["run", ...ordered.map((axis) => axis.label)].join("\t"),
        ...runs.flatMap((run, r) =>
          kept[r] === 1
            ? [[runLabel(run), ...ordered.map((axis) => valueText(axis, run))].join("\t")]
            : [],
        ),
      ].join("\n"),
    },
  ];

  /** The next kept run from `index` in color order, for the arrow keys. */
  const stepRun = (index: number, by: 1 | -1): string | null => {
    for (let place = (rank[index] ?? 0) + by; place >= 0 && place < runs.length; place += by) {
      const r = drawOrder[place] ?? 0;
      if (kept[r] === 1) {
        return `run:${runs[r]?.id ?? ""}`;
      }
    }
    return null;
  };
  /** The best kept run, where the keys go down from an axis. */
  const strongest = (): string | null => {
    for (let place = runs.length - 1; place >= 0; place -= 1) {
      const r = drawOrder[place] ?? 0;
      if (kept[r] === 1) {
        return `run:${runs[r]?.id ?? ""}`;
      }
    }
    return null;
  };

  const describe = (datum: SweepDatum<R>): string => {
    if (datum.kind === "axis") {
      const scale = scales.get(datum.axis.id);
      const format = formatOf(datum.axis);
      const brush = brushes.get(datum.axis.id);
      const range = scale
        ? datum.axis.categories
          ? datum.axis.categories.join(", ")
          : `${format(scale.min)} to ${format(scale.max)}`
        : "";
      return `${datum.axis.label}, a ${datum.axis.kind}: ${range}${brush && scale ? `; kept from ${format(scale.fromUnit(Math.min(brush.from, brush.to)))} to ${format(scale.fromUnit(Math.max(brush.from, brush.to)))}` : ""}`;
    }
    return runText(datum.run);
  };
  const tooltip = (datum: SweepDatum<R>): ChartTip | null => {
    if (datum.kind === "axis") {
      const scale = scales.get(datum.axis.id);
      const format = formatOf(datum.axis);
      const brush = brushes.get(datum.axis.id);
      return {
        label: datum.axis.label,
        items: [
          {
            id: "kind",
            label: datum.axis.kind === "result" ? "Result" : "Parameter",
            icon: datum.axis.kind === "result" ? GaugeIcon : FadersHorizontalIcon,
            value:
              scale && !datum.axis.categories
                ? `${format(scale.min)} to ${format(scale.max)}`
                : undefined,
            note: datum.axis.categories?.join(", "),
          },
          ...(brush && scale
            ? [
                {
                  id: "brush",
                  label: "Kept",
                  value: `${format(scale.fromUnit(Math.min(brush.from, brush.to)))} to ${format(scale.fromUnit(Math.max(brush.from, brush.to)))}`,
                  color: paintCss("focus"),
                },
              ]
            : []),
        ],
      };
    }
    if (!isKept(datum.run.id)) {
      return null;
    }
    return {
      label: runLabel(datum.run),
      items: ordered.map((axis) => ({
        id: axis.id,
        label: axis.label,
        value: valueText(axis, datum.run),
        icon: axis.kind === "result" ? GaugeIcon : FadersHorizontalIcon,
        color:
          axis.id === colorAxis?.id ? paintCss({ heat: (steps[datum.index] ?? 1) / 8 }) : undefined,
      })),
    };
  };

  const bestRun = colorAxis ? runs[drawOrder[runs.length - 1] ?? -1] : undefined;
  const summary = `${numbers.count(runs.length, "run")} across ${numbers.count(
    axes.filter((axis) => axis.kind === "parameter").length,
    "parameter",
  )} and ${numbers.count(axes.filter((axis) => axis.kind === "result").length, "result")}, colored by ${colorAxis?.label ?? "nothing"}.${
    brushes.size > 0
      ? ` ${numbers.number(keptCount)} kept by ${numbers.count(brushes.size, "filter")}.`
      : ""
  }${bestRun && colorAxis ? ` The best ${colorAxis.label} is ${valueText(colorAxis, bestRun)}, from ${runLabel(bestRun)}.` : ""}`;

  const colorScale = colorAxis ? scales.get(colorAxis.id) : undefined;
  const legendSteps = [0, 1 / 3, 2 / 3, 1];
  return (
    <ChartCardOrBare
      card={card}
      actions={chartActions}
      end={
        <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
          {keptCount < runs.length
            ? `${numbers.number(keptCount)} of ${numbers.count(runs.length, "run")}`
            : numbers.count(runs.length, "run")}
        </Text>
      }
    >
      <div ref={box} style={{ overflowX: width > measured && measured > 0 ? "auto" : "hidden" }}>
        <Chart<SweepDatum<R>>
          label={label}
          summary={summary}
          height={height}
          width={measured > 0 ? width : undefined}
          x={{ domain: [-0.5, ordered.length - 0.5] }}
          y={{ domain: [BOTTOM, TOP] }}
          layout={layout}
          drag="region"
          onRegion={onRegion}
          selectionFades={false}
          selected={selected ? `run:${selected.id}` : null}
          onSelect={(datum) => {
            const run = datum?.kind === "run" && isKept(datum.run.id) ? datum.run : null;
            setSelectedId(run?.id ?? null);
            onSelect?.(run);
          }}
          onHover={(datum) => setPointedId(datum?.kind === "run" ? datum.run.id : null)}
          onActivate={(datum) => {
            if (datum.kind === "axis") {
              setColorBy(datum.axis.id);
            }
          }}
          navigate={(datum, direction) => {
            if (datum.kind === "axis") {
              const at = shownOrder.indexOf(datum.axis.id);
              if (direction === "down") {
                return strongest();
              }
              const next =
                shownOrder[at + (direction === "right" ? 1 : direction === "left" ? -1 : 0)];
              return direction === "up" || next === undefined ? null : `axis:${next}`;
            }
            // Up from a run reaches the axes, at the one it's colored by, as down from one reaches the runs.
            if (direction === "up") {
              return colorAxis ? `axis:${colorAxis.id}` : null;
            }
            return direction === "down"
              ? null
              : stepRun(datum.index, direction === "right" ? 1 : -1);
          }}
          describe={describe}
          tooltip={tooltip}
          actions={markActions}
          chartActions={chartActions}
          overlay={overlay}
          style={{ cursor: "crosshair" }}
        >
          {(t) => (
            <Box style={{ pointerEvents: "none" }}>
              {ordered.map((axis, a) => (
                <AxisLabels
                  key={axis.id}
                  axis={axis}
                  scale={scales.get(axis.id)}
                  format={formatOf(axis)}
                  x={t.x(a)}
                  column={t.x(1) - t.x(0)}
                  top={t.y(1)}
                  bottom={t.y(0)}
                  y={(unit) => t.y(unit)}
                  colored={axis.id === colorAxis?.id}
                  brush={brushes.get(axis.id)}
                />
              ))}
            </Box>
          )}
        </Chart>
      </div>
      <Group gap={12} wrap="wrap">
        {colorAxis && colorScale ? (
          <Group gap={8} wrap="wrap">
            <PaletteIcon size={14} style={{ color: "var(--graffiti-chart-axis)" }} />
            <Text fz="xs" fw={500} style={{ whiteSpace: "nowrap" }}>
              {colorAxis.label}
            </Text>
            <ChartLegend
              align="start"
              items={legendSteps.map((amount) => {
                const unit = colorAxis.better === "lower" ? 1 - amount : amount;
                return {
                  id: String(amount),
                  label: formatOf(colorAxis)(colorScale.fromUnit(unit)),
                  color: paintCss({ heat: heatStep(HEAT_FLOOR + (1 - HEAT_FLOOR) * amount) / 8 }),
                };
              })}
            />
          </Group>
        ) : null}
        {keptCount < runs.length ? (
          <ChartLegend
            align="start"
            items={[{ id: "out", label: "Filtered out", color: paintCss("idle") }]}
          />
        ) : null}
      </Group>
      {selected ? (
        <Group gap={6} wrap="wrap">
          <Text fz="xs" fw={600} ff="monospace">
            {runLabel(selected)}
          </Text>
          {ordered.map((axis) => (
            <Group
              key={axis.id}
              gap={4}
              wrap="nowrap"
              style={{
                padding: "1px 6px",
                borderRadius: "var(--mantine-radius-sm)",
                cornerShape: "squircle",
                background: "var(--graffiti-chart-hover)",
              }}
            >
              {axis.kind === "result" ? (
                <GaugeIcon size={12} />
              ) : (
                <FadersHorizontalIcon size={12} />
              )}
              <Text span fz="xs" c="dimmed">
                {axis.label}
              </Text>
              <Text span fz="xs" fw={600}>
                {valueText(axis, selected)}
              </Text>
            </Group>
          ))}
        </Group>
      ) : null}
    </ChartCardOrBare>
  );
}

/**
 * An axis' name over it, its ticks beside it on the card's color, as LinesAndAreas' notes sit, so
 * they read over thousands of lines, and the range a brush keeps under it.
 */
function AxisLabels({
  axis,
  scale,
  format,
  x,
  column,
  top,
  bottom,
  y,
  colored,
  brush,
}: {
  axis: SweepAxis;
  scale: SweepScale | undefined;
  format: (value: number) => string;
  x: number;
  column: number;
  top: number;
  bottom: number;
  y: (unit: number) => number;
  colored: boolean;
  brush: SweepBrush | undefined;
}): ReactElement {
  const KindIcon = axis.kind === "result" ? GaugeIcon : FadersHorizontalIcon;
  const label = {
    position: "absolute",
    whiteSpace: "nowrap",
    fontSize: "var(--graffiti-chart-font-size)",
    fontVariantNumeric: "tabular-nums",
    userSelect: "none",
  } as const;
  return (
    <>
      <Stack
        gap={0}
        align="center"
        style={{ position: "absolute", left: x - column / 2, width: column, top: top - 40 }}
      >
        <Group
          gap={4}
          wrap="nowrap"
          style={{
            maxWidth: column - 6,
            color: colored ? paintCss({ heat: 1 }) : undefined,
          }}
        >
          <KindIcon size={12} style={{ flex: "none" }} />
          <Text span fz="xs" fw={600} truncate c="inherit">
            {axis.label}
          </Text>
        </Group>
      </Stack>
      {scale
        ? sweepTicks(axis, scale, bottom - top).map((tick) => (
            <span
              key={tick.unit}
              style={{
                ...label,
                left: x + 3,
                top: y(tick.unit) - 8,
                maxWidth: column / 2 - 6,
                overflow: "hidden",
                textOverflow: "ellipsis",
                lineHeight: "16px",
                padding: "0 3px",
                color: "var(--graffiti-chart-axis)",
                background: "var(--graffiti-chart-panel)",
                borderRadius: "var(--mantine-radius-xs)",
                cornerShape: "squircle",
              }}
            >
              {format(tick.value)}
            </span>
          ))
        : null}
      {brush && scale ? (
        <span
          style={{
            ...label,
            left: x,
            top: bottom + 8,
            transform: "translateX(-50%)",
            maxWidth: column - 6,
            overflow: "hidden",
            textOverflow: "ellipsis",
            color: "var(--graffiti-chart-focus)",
            fontWeight: 600,
          }}
        >
          {axis.categories
            ? axis.categories
                .filter((_, index) => {
                  const unit = scale.toUnit(index);
                  return (
                    unit >= Math.min(brush.from, brush.to) - 1e-6 &&
                    unit <= Math.max(brush.from, brush.to) + 1e-6
                  );
                })
                .join(", ")
            : `${format(scale.fromUnit(Math.min(brush.from, brush.to)))} to ${format(scale.fromUnit(Math.max(brush.from, brush.to)))}`}
        </span>
      ) : null}
    </>
  );
}
