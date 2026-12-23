import { numberFormats } from "@graffiti/shared/format/format.js";
import { timeOfDayLabel, timeRangeLabel } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon, Anchor, Group, Text, Tooltip } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  ChartScatterIcon,
  ClockIcon,
  FileArrowDownIcon,
  MagnifyingGlassPlusIcon,
  RulerIcon,
  SealCheckIcon,
  SelectionIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartAxisTitle } from "../ChartAxisTitle.tsx";
import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { colorByAction, copyAction, resetZoomAction, zoomToAction } from "../core/actions.ts";
import { BYTE_TICKS } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartTip } from "../core/Chart.tsx";
import { squircle } from "../core/draw.ts";
import { formatBytes, formatElapsed } from "../core/format.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartBox, ChartMark } from "../core/scene.ts";
import type { ChartTheme } from "../core/theme.ts";
import { useScopedTimeView } from "../core/time.tsx";
import type { TimeRange } from "../core/time.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import type { ChartTransform } from "../core/transform.ts";
import { valueExtent } from "../scale.ts";
import { dotPaint, eventsInRegion, linearTop, logDomain, scatterLayout } from "./scatter.ts";
import type { ScatterAxis, ScatterEvent, ScatterGroup, ScatterPlot } from "./scatter.ts";
import { scatterValueDomain } from "./scatterLayout.ts";

/** One way to color the dots, for the Color by submenu: by route, by service. */
export interface ScatterColoring<D> {
  readonly id: string;
  readonly label: string;
  readonly icon: Icon;
  readonly groups: ReadonlyArray<ScatterGroup>;
  readonly groupOf: (event: D) => string;
}

export type ScatterProps<D extends ScatterEvent> = ChartCardOrLabel & {
  events: ReadonlyArray<D>;
  /** The window the time axis spans. */
  range: TimeRange;
  /** The Color by options, the first shown by default; Status is added after them. */
  colorBy: ReadonlyArray<ScatterColoring<D>>;
  /** What one event is, in words: "request", "command". */
  noun?: string | undefined;
  /** What `bytes` measures, for plotting against size: "response", "output". */
  sizeName?: string | undefined;
  /** A dot's own menu items, ahead of Zoom to this and Copy: "Open its trace". */
  actions?: ((event: D) => ReadonlyArray<Action>) | undefined;
  /** Where a selected region's events open together: "Show these traces". */
  regionLink?: ((events: ReadonlyArray<D>) => { label: string; href: string }) | undefined;
  /** The chart's height in pixels, the axis labels under it included. */
  height?: number | undefined;
  /**
   * Two measures against each other, in place of duration against time or size: a correlation's
   * pair. Both axes read linear, and Color by offers only `colorBy`.
   */
  plot?: ScatterPlot<D> | undefined;
  /** The selected event's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((event: D | null) => void) | undefined;
};

const STATUS = "status";
const STATUS_GROUPS = [
  { id: "succeeded", label: "Succeeded", paint: "ok" },
  { id: "failed", label: "Failed", paint: "error" },
] as const;
const AXIS_LABELS = 22;
const GUTTER = 48;
const ZOOM_AROUND = 5 * 60_000;

interface ResolvedGroup {
  readonly id: string;
  readonly label: string;
  readonly paint: ChartPaint;
}

/**
 * One dot per event: how long it took against when it ran or how big its response was, colored by
 * what it was, failures in red. Drag a box to select a cluster, then open its events together;
 * the legend hides groups, and the time axis zooms with ⌘-scroll or pinch.
 */
export function Scatter<D extends ScatterEvent>(props: ScatterProps<D>): ReactElement {
  return (
    <TimeScope full={props.range}>
      <ScatterCard {...props} />
    </TimeScope>
  );
}

function ScatterCard<D extends ScatterEvent>({
  events,
  range,
  colorBy,
  noun = "request",
  sizeName = "response",
  actions,
  regionLink,
  height = 302,
  plot,
  selected,
  initialSelected,
  onSelect,
  ...props
}: ScatterProps<D>): ReactElement {
  const named = resolveChartCard(props, { icon: ChartScatterIcon, color: "violet" });
  const sync = useScopedTimeView();
  const clock = useTimeClock();
  const nouns = `${noun}s`;
  const numbers = numberFormats(clock.region);
  const count = (value: number) => numbers.count(value, noun, nouns);
  const sizes = events.some((event) => event.bytes !== undefined);
  const [axis, setAxis] = useState<ScatterAxis>("time");
  const [scale, setScale] = useState<"log" | "linear">("log");
  const [coloringId, setColoringId] = useState(colorBy[0]?.id ?? STATUS);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [region, setRegion] = useState<ChartBox | null>(null);

  const coloring = colorBy.find((each) => each.id === coloringId);
  const byStatus = coloring === undefined;
  const groupOf = useMemo(
    () => (coloring ? coloring.groupOf : (event: D) => (event.failed ? "failed" : "succeeded")),
    [coloring],
  );
  const groups: ReadonlyArray<ResolvedGroup> = useMemo(
    () =>
      coloring
        ? coloring.groups.map((group) => ({ ...group, paint: { color: group.color } }))
        : STATUS_GROUPS,
    [coloring],
  );
  const colors = useMemo(
    () => new Map(groups.map((group) => [group.id, group.paint] as const)),
    [groups],
  );

  const durations = useMemo(() => events.map((event) => event.ms), [events]);
  const linearMax = useMemo(() => linearTop(durations), [durations]);
  const yDomain = useMemo(
    () =>
      plot
        ? scatterValueDomain(events.map(plot.y.value))
        : scale === "log"
          ? logDomain(durations)
          : ([0, linearMax] as const),
    [plot, events, scale, durations, linearMax],
  );
  const sizeDomain = useMemo(
    () => logDomain(events.flatMap((event) => (event.bytes === undefined ? [] : [event.bytes]))),
    [events],
  );
  const xDomain = useMemo(
    () =>
      plot
        ? scatterValueDomain(events.map(plot.x.value))
        : axis === "time"
          ? ([range.from, range.to] as const)
          : sizeDomain,
    [plot, events, axis, range.from, range.to, sizeDomain],
  );
  // Time zooms only when it's what the x axis reads.
  const overTime = axis === "time" && !plot;

  const layout = useCallback(
    (): ReadonlyArray<ChartMark<D>> =>
      scatterLayout(events, {
        axis,
        scale,
        linearMax,
        groupOf,
        colors,
        byStatus,
        hidden,
        plot,
      }),
    [events, axis, scale, linearMax, groupOf, colors, byStatus, hidden, plot],
  );

  const picked = useMemo(
    () =>
      region
        ? eventsInRegion(events, region, { axis, scale, linearMax, groupOf, hidden, plot })
        : [],
    [region, events, axis, scale, linearMax, groupOf, hidden, plot],
  );
  // The region lights the dots inside it and is drawn over them, so brushing lays nothing out.
  const pickedIds = useMemo(
    () => (region ? new Set(picked.map((event) => event.id)) : null),
    [region, picked],
  );
  const regionOverlay = (ctx: CanvasRenderingContext2D, t: ChartTransform, theme: ChartTheme) => {
    if (!region) {
      return;
    }
    const [x0, x1] = [t.x(region.x), t.x(region.x + region.w)];
    const [y0, y1] = [t.y(region.y), t.y(region.y + region.h)];
    ctx.beginPath();
    squircle(ctx, Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0), 3);
    ctx.fillStyle = theme.paint("selection");
    ctx.fill();
    ctx.strokeStyle = theme.paint("focus");
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  const pickedWords = (list: ReadonlyArray<D>) =>
    plot
      ? count(list.length)
      : `${count(list.length)}, ${numbers.number(list.filter((event) => event.failed).length)} failed`;

  const zoomTo = (from: number, to: number) => sync.setView({ from, to });
  const zoomed = sync.view.to - sync.view.from < sync.full.to - sync.full.from;

  const options = (): Array<Action> => [
    ...(sizes && !plot
      ? [
          {
            group: "other" as const,
            label: axis === "time" ? `Plot against ${sizeName} size` : "Plot against time",
            icon: axis === "time" ? FileArrowDownIcon : ClockIcon,
            onSelect: () => {
              setAxis(axis === "time" ? "size" : "time");
              setRegion(null);
            },
          },
        ]
      : []),
    colorByAction(
      coloringId,
      [
        ...colorBy.map((each) => ({ value: each.id, label: each.label, icon: each.icon })),
        ...(plot ? [] : [{ value: STATUS, label: "Status", icon: SealCheckIcon }]),
      ],
      (value) => {
        setColoringId(value);
        setHidden(new Set());
      },
    ),
    ...(plot
      ? []
      : [
          {
            group: "other" as const,
            label: scale === "log" ? "Linear scale" : "Log scale",
            icon: RulerIcon,
            onSelect: () => {
              setScale(scale === "log" ? "linear" : "log");
              setRegion(null);
            },
          },
        ]),
  ];

  const regionActions = (): Array<Action> => {
    if (!region) {
      return [];
    }
    const link = regionLink?.(picked);
    return [
      ...(link
        ? [
            {
              group: "primary" as const,
              label: link.label,
              icon: ArrowSquareOutIcon,
              href: link.href,
            },
          ]
        : []),
      ...(overTime
        ? [zoomToAction(() => zoomTo(region.x, region.x + region.w), "Zoom to selection")]
        : []),
      copyAction(`${noun} IDs`, picked.map((event) => event.id).join("\n")),
      { group: "other", label: "Clear selection", icon: XIcon, onSelect: () => setRegion(null) },
    ];
  };

  const eventActions = (event: D): Array<Action> => [
    ...(actions?.(event) ?? []),
    ...(overTime
      ? [
          {
            group: "other" as const,
            label: "Zoom to this",
            icon: MagnifyingGlassPlusIcon,
            onSelect: () => zoomTo(event.at - ZOOM_AROUND, event.at + ZOOM_AROUND),
          },
        ]
      : []),
    copyAction(`${noun} ID`, event.id),
  ];

  const dotColor = (event: D) => paintCss(dotPaint(event, { groupOf, colors, byStatus }));
  const tooltip = (event: D): ChartTip => ({
    label: event.name,
    items: plot
      ? [
          {
            id: "x",
            label: plot.x.label,
            value: plot.x.format(plot.x.value(event)),
            color: dotColor(event),
          },
          { id: "y", label: plot.y.label, value: plot.y.format(plot.y.value(event)) },
          { id: "at", label: "At", value: timeOfDayLabel(event.at, clock) },
        ]
      : durationItems(event),
  });
  const durationItems = (event: D): ChartTip["items"] => [
    {
      id: "took",
      label: event.failed ? "Failed" : "Took",
      value: formatElapsed(event.ms),
      color: dotColor(event),
    },
    ...(event.bytes !== undefined
      ? [
          {
            id: "size",
            label: sizeName.charAt(0).toUpperCase() + sizeName.slice(1),
            value: numbers.fileSize(event.bytes),
          },
        ]
      : []),
    { id: "at", label: "At", value: timeOfDayLabel(event.at, clock) },
  ];

  const shown = events.filter((event) => !hidden.has(groupOf(event)));
  const summary = (() => {
    if (events.length === 0) {
      return `No ${nouns} ${timeRangeLabel(range.from, range.to, clock)}.`;
    }
    if (plot) {
      const spread = ({ label: name, value, format }: ScatterPlot<D>["x"]) => {
        const [low, high] = valueExtent(events, value);
        return `${name} from ${format(low)} to ${format(high)}`;
      };
      return `${count(events.length)} ${timeRangeLabel(range.from, range.to, clock)}, ${spread(plot.x)} and ${spread(plot.y)}.`;
    }
    let fastest = Infinity;
    let slowest = 0;
    let failed = 0;
    for (const event of events) {
      fastest = Math.min(fastest, event.ms);
      slowest = Math.max(slowest, event.ms);
      failed += event.failed ? 1 : 0;
    }
    return `${count(events.length)} ${timeRangeLabel(range.from, range.to, clock)}, from ${formatElapsed(fastest)} to ${formatElapsed(slowest)}; ${numbers.number(failed)} failed.`;
  })();

  const link = regionLink && region ? regionLink(picked) : null;
  return (
    <ChartCardOrBare
      card={named.card}
      actions={() => [
        ...options(),
        ...(zoomed && overTime ? [resetZoomAction(() => sync.setView(sync.full))] : []),
      ]}
    >
      <ChartLegend
        align="start"
        items={groups.map((group) => ({
          id: group.id,
          label: group.label,
          color: paintCss(group.paint),
        }))}
        hidden={hidden}
        onToggle={(next) => {
          setHidden(next);
          setRegion(null);
        }}
      />
      {plot ? <ChartAxisTitle axis="y">{plot.y.label}</ChartAxisTitle> : null}
      <Chart<D>
        label={`${named.label}: ${count(shown.length)}`}
        summary={summary}
        height={height}
        x={{
          domain: xDomain,
          spec: plot
            ? { type: "linear", format: plot.x.format }
            : axis === "time"
              ? { type: "time" }
              : { type: "log", format: formatBytes, ticks: BYTE_TICKS },
          zoom: overTime,
          labels: AXIS_LABELS,
        }}
        y={{
          domain: yDomain,
          spec: plot
            ? { type: "linear", format: plot.y.format }
            : scale === "log"
              ? { type: "log", format: formatElapsed }
              : { type: "linear", format: formatElapsed },
          labels: GUTTER,
          grid: true,
        }}
        drag="region"
        onRegion={(box) => {
          setRegion(box);
          if (!box) {
            return undefined;
          }
          return `${pickedWords(eventsInRegion(events, box, { axis, scale, linearMax, groupOf, hidden, plot }))} selected`;
        }}
        layout={layout}
        lit={pickedIds}
        overlay={regionOverlay}
        describe={(event) =>
          plot
            ? `${event.name}, ${plot.x.label} ${plot.x.format(plot.x.value(event))}, ${plot.y.label} ${plot.y.format(plot.y.value(event))}`
            : `${event.name}, ${formatElapsed(event.ms)}${event.failed ? ", failed" : ""}`
        }
        tooltip={tooltip}
        actions={eventActions}
        selected={selected}
        initialSelected={initialSelected}
        onSelect={onSelect}
        chartActions={() => [...regionActions(), ...options()]}
        link={(event) => ({
          kind: "span",
          id: event.id,
          label: event.name,
          at: event.at,
        })}
      />
      {plot ? <ChartAxisTitle axis="x">{plot.x.label}</ChartAxisTitle> : null}
      {region ? (
        <Group gap={12} wrap="nowrap">
          <SelectionIcon size={14} color={paintCss("focus")} />
          <Text fz="sm">{pickedWords(picked)}</Text>
          {link ? (
            <Anchor href={link.href} fz="sm">
              <Group gap={4} wrap="nowrap">
                <ArrowSquareOutIcon size={14} />
                {link.label}
              </Group>
            </Anchor>
          ) : null}
          <Tooltip label="Clear selection">
            <ActionIcon
              size="sm"
              variant="subtle"
              color="gray"
              aria-label="Clear selection"
              onClick={() => setRegion(null)}
            >
              <XIcon size={14} />
            </ActionIcon>
          </Tooltip>
        </Group>
      ) : null}
    </ChartCardOrBare>
  );
}

export type { ScatterEvent, ScatterGroup, ScatterMeasure, ScatterPlot } from "./scatter.ts";
