import { timeOfDayLabel, timeRangeLabel } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Stack, Text } from "@mantine/core";
import {
  ChartLineUpIcon,
  CopyIcon,
  EyeIcon,
  EyeSlashIcon,
  LineSegmentsIcon,
  NoteIcon,
  RocketLaunchIcon,
  SquareHalfBottomIcon,
  StackIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import { VALUE_TICK_GAP, linearTicks, roundTop } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartPointer, ChartTip } from "../core/Chart.tsx";
import { useChartSelection } from "../core/internal/chartState.ts";
import { crosshairMark } from "../core/internal/crosshair.ts";
import { drawCursorDots } from "../core/internal/cursorDots.ts";
import type { ChartTheme } from "../core/internal/theme.ts";
import type { ChartTransform } from "../core/internal/transform.ts";
import { timeLink } from "../core/link.tsx";
import { paintCss } from "../core/paint.ts";
import type { ChartColor, ChartPaint } from "../core/paint.ts";
import { useSameTop } from "../core/sameScale.tsx";
import type { ChartMark } from "../core/scene.ts";
import { useScopedTimeView } from "../core/time.tsx";
import type { TimeRange } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import { valueExtent } from "../internal/scale.ts";
import { stackBands } from "../internal/stack.ts";
import { timeMarkerKeyStep } from "../internal/timeMarkerKeys.ts";
import { bandsMax, measuredRuns, pointAt, seriesCsv, seriesExtremes } from "./series.ts";
import type { SeriesPoint } from "./series.ts";

/** One line over time: a value every `step` from `start`. */
export interface LineSeries {
  readonly id: string;
  readonly label: string;
  readonly color: ChartPaint;
  /** `null` for a point nothing measured, such as while a machine slept: the line breaks there. */
  readonly values: ReadonlyArray<number | null>;
}

/** Something that happened at a moment, marked where it did: a deploy, a rollback, an alert. */
export interface TimeMarker {
  readonly id: string;
  readonly at: number;
  /** When it ended, for an incident or an alert. */
  readonly until?: number | undefined;
  readonly title: string;
  /** Who or what did it, for its tooltip. */
  readonly by?: string | undefined;
  readonly icon: Icon;
  readonly color: ChartColor;
}

/** A note at a moment, written along the top: "Context compacted on 6 threads". */
export interface TimeNote {
  readonly id: string;
  readonly at: number;
  readonly label: string;
}

export type LinesMode = "stacked" | "overlaid";
export type LinesShape = "area" | "line";

/**
 * What someone points at, selects, or opens a menu on: a series, a moment (every series' value at
 * one step), or a marker. Each `id` is what `selected` takes: `series:<id>`, `moment:<index>`, or
 * `marker:<id>`.
 */
export type LinesAndAreasDatum =
  | { readonly kind: "series"; readonly id: string; readonly series: LineSeries }
  | { readonly kind: "moment"; readonly id: string; readonly index: number; readonly at: number }
  | { readonly kind: "marker"; readonly id: string; readonly marker: TimeMarker };

export type LinesAndAreasProps = ChartCardOrLabel & {
  /** When the first point is, and the time between points, in milliseconds. */
  start: number;
  step: number;
  /** Stacked in this order, the first at the bottom. */
  series: ReadonlyArray<LineSeries>;
  format: (value: number) => string;
  /** What a value counts, for screen readers: "requests a second". */
  unit: string;
  markers?: ReadonlyArray<TimeMarker> | undefined;
  notes?: ReadonlyArray<TimeNote> | undefined;
  /** A mark's own items, before the chart's, like a link to a marker's deploy. */
  actions?: ((datum: LinesAndAreasDatum) => ReadonlyArray<Action>) | undefined;
  /** The selected mark's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: LinesAndAreasDatum | null) => void) | undefined;
  initialMode?: LinesMode | undefined;
  initialShape?: LinesShape | undefined;
  height?: number | undefined;
  /**
   * Writes each line's name and last value where it ends, in place of the legend, the values along
   * the left, and the gridlines, for a picture no one can point at. For a few overlaid lines whose
   * ends are apart.
   */
  namesAtEnds?: boolean | undefined;
};

type LinesDatum = LinesAndAreasDatum;

/** A marker's moment with ten minutes on each side, which clicking it selects and Zoom to this shows. */
function markerRange(marker: TimeMarker): TimeRange {
  return { from: marker.at - 10 * 60_000, to: (marker.until ?? marker.at) + 10 * 60_000 };
}

/** How far from the top marker chips sit, in pixels. */
const CHIP_Y = 10;
/** How far from a line, in pixels, the pointer still finds it, so a thin line is easy to point at. */
const LINE_REACH = 10;
/** A name at a line's end: its text size, and how far its middle sits from the line, in pixels. */
const END_NAME = { size: 13, gap: 13 };

/**
 * Series over time as lines or areas, stacked or overlaid, with deploys and other moments marked
 * where they happened and notes along the top. The legend hides a series (Alt-click shows only
 * it), the menu switches stacking and shape, and the y axis fits what's in view as it zooms. It
 * shares its time axis with the charts in a `TimeSync`, or keeps its own.
 */
export function LinesAndAreas(props: LinesAndAreasProps): ReactElement {
  const count = props.series[0]?.values.length ?? 0;
  const full = useMemo(
    () => ({ from: props.start, to: props.start + Math.max(1, count - 1) * props.step }),
    [props.start, props.step, count],
  );
  return (
    <TimeScope full={full}>
      <LinesAndAreasChart {...props} full={full} count={count} />
    </TimeScope>
  );
}

/** Nothing, as one value each, so a default keeps what depends on it from rerunning. */
const NO_MARKERS: ReadonlyArray<TimeMarker> = [];
const NO_NOTES: ReadonlyArray<TimeNote> = [];

function LinesAndAreasChart({
  start,
  step,
  series,
  format,
  unit,
  markers = NO_MARKERS,
  notes = NO_NOTES,
  actions: datumActions,
  initialMode = "stacked",
  initialShape = "area",
  height = 180,
  namesAtEnds = false,
  full,
  count,
  ...props
}: LinesAndAreasProps & { full: TimeRange; count: number }): ReactElement {
  const named = resolveChartCard(props, { icon: ChartLineUpIcon, color: "blue" });
  const sync = useScopedTimeView();
  const clock = useTimeClock();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [mode, setMode] = useState<LinesMode>(initialMode);
  const [shape, setShape] = useState<LinesShape>(initialShape);
  const [showMarkers, setShowMarkers] = useState(true);
  const [selected, setSelected] = useChartSelection(props.selected, props.initialSelected);
  const stacked = mode === "stacked";
  const visible = useMemo(() => series.filter((each) => !hidden.has(each.id)), [series, hidden]);
  const bands = useMemo(
    () => stackBands(visible, stacked ? "stacked" : "overlaid"),
    [visible, stacked],
  );
  // Room over the highest line, for the markers and notes along the top, or for its name.
  const headroom = namesAtEnds
    ? Math.max(1.15, height / Math.max(1, height - END_NAME.gap - END_NAME.size))
    : 1.15;
  // The y axis tops out a round number over the highest value, so it changes only
  // when the data crosses a step.
  const fullTop = roundTop(bandsMax(bands.values(), 0, count - 1) * headroom, 8);

  // The y axis fits the points in view, with one on each side so the lines run off the edges.
  const { view } = sync;
  const top = useSameTop(
    roundTop(
      bandsMax(
        bands.values(),
        pointAt(view.from, start, step, count) - 1,
        pointAt(view.to, start, step, count) + 1,
      ) * headroom,
      8,
    ),
  );
  const yView = useMemo(() => [0, top] as const, [top]);
  const ticks = useMemo(() => linearTicks([0, top], height, VALUE_TICK_GAP), [top, height]);

  // Null without names, so a formatter written inline redraws only the charts that write with it.
  const formatEnd = namesAtEnds ? format : null;
  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<LinesDatum>> => {
      const marks: Array<ChartMark<LinesDatum>> = [];
      const [y0, y1] = frame.view.y;
      const atPixel = (py: number) => y1 - (py / Math.max(1, frame.height)) * (y1 - y0);
      // The pointer and the keys read every series' value at any moment.
      marks.push(
        crosshairMark<LinesDatum>({
          steps: Array.from({ length: count }, (_, index) => ({
            at: start + index * step,
            id: `moment:${index}`,
            datum: { kind: "moment", id: `moment:${index}`, index, at: start + index * step },
          })),
          y: [0, fullTop],
        }),
      );
      // The first series draws last, on top, as the legend reads.
      for (const each of [...visible].reverse()) {
        const band = bands.get(each.id) ?? [];
        const id = `series:${each.id}`;
        const datum: LinesDatum = { kind: "series", id, series: each };
        const tops = band.map(([, value], index) => [start + index * step, value] as const);
        const stretches = measuredRuns(each.values);
        if (shape === "area") {
          const bottoms = band.map(([value], index) => [start + index * step, value] as const);
          marks.push({
            kind: "path",
            id,
            // Overlaid areas cover each other, so only their lines are pointed at.
            datum: stacked ? datum : undefined,
            points: tops,
            stretches,
            curve: "monotone",
            close: stacked ? { along: bottoms } : { baseline: 0 },
            fill: each.color,
            opacity: stacked ? 0.28 : 0.14,
          });
        }
        // One mark a series is pointed at: its stacked area, or else its line, which reaches
        // further than it draws. The other shares its id only to fade with it.
        marks.push({
          kind: "path",
          id,
          datum: stacked && shape === "area" ? undefined : datum,
          points: tops,
          stretches,
          curve: "monotone",
          stroke: each.color,
          lineWidth: 1.5,
          reach: LINE_REACH,
        });
      }
      if (formatEnd) {
        const ends = visible
          .flatMap((each) => {
            const last = measuredRuns(each.values).at(-1)?.[1];
            const value = last === undefined ? undefined : bands.get(each.id)?.[last]?.[1];
            return last === undefined || value === undefined
              ? []
              : [{ each, at: start + last * step, value }];
          })
          .toSorted((a, b) => b.value - a.value);
        let above = -Infinity;
        ends.forEach(({ each, at, value }) => {
          const line = ((y1 - value) / (y1 - y0)) * frame.height;
          const isClear = line - END_NAME.gap >= above + END_NAME.gap * 2;
          const name = isClear
            ? line - END_NAME.gap
            : Math.max(line + END_NAME.gap, above + END_NAME.gap * 2);
          above = name;
          marks.push({
            kind: "text",
            x: at,
            y: value,
            dy: name - line,
            align: "right",
            size: END_NAME.size,
            weight: 600,
            text: `${each.label} ${formatEnd(value)}`,
            fill: each.color,
          });
        });
      }
      if (showMarkers) {
        for (const marker of markers) {
          marks.push(
            {
              kind: "rule",
              axis: "x",
              at: marker.at,
              stroke: { color: marker.color },
              dash: [3, 3],
              layer: "front",
            },
            {
              kind: "point",
              id: `marker:${marker.id}`,
              datum: { kind: "marker", id: `marker:${marker.id}`, marker },
              x: marker.at,
              y: atPixel(CHIP_Y),
              r: 8,
              shape: "square",
              fill: { color: marker.color, part: "fill" },
              icon: marker.icon,
              iconPaint: { color: marker.color },
              fades: false,
              layer: "front",
            },
          );
        }
      }
      return marks;
    },
    [count, start, step, fullTop, visible, bands, shape, stacked, showMarkers, markers, formatEnd],
  );

  const time = (index: number) => timeOfDayLabel(start + index * step, clock);
  const valuesAt = (index: number): Array<ChartTooltipItem> => {
    const items: Array<ChartTooltipItem> = [...visible].reverse().flatMap((each) => {
      const value = each.values[index] ?? null;
      return value === null
        ? []
        : [{ id: each.id, label: each.label, value: format(value), color: paintCss(each.color) }];
    });
    if (items.length === 0) {
      return [{ id: "none", label: "No data" }];
    }
    if (stacked && visible.length > 1) {
      const total = visible.reduce((sum, each) => sum + (each.values[index] ?? 0), 0);
      items.push({ id: "total", label: "Total", value: format(total) });
    }
    return items;
  };
  const pointUnder = (at: number | null) => (at !== null ? pointAt(at, start, step, count) : null);

  const tooltip = (datum: LinesDatum, under: ChartPointer | null): ChartTip | null => {
    if (datum.kind === "marker") {
      const { marker } = datum;
      return {
        label: marker.title,
        items: [
          { id: "at", label: "Time", value: timeOfDayLabel(marker.at, clock) },
          ...(marker.by ? [{ id: "by", label: "By", value: marker.by }] : []),
        ],
      };
    }
    const index = datum.kind === "moment" ? datum.index : pointUnder(under?.x ?? null);
    return index === null ? null : { label: time(index), items: valuesAt(index) };
  };

  const describe = (datum: LinesDatum): string => {
    switch (datum.kind) {
      case "moment":
        return `${time(datum.index)}: ${valuesAt(datum.index)
          .map((item) => (item.value === undefined ? item.label : `${item.label} ${item.value}`))
          .join(", ")}`;
      case "series": {
        const known = datum.series.values.filter((value) => value !== null);
        const [low, high] = valueExtent(known);
        return known.length === 0
          ? `${datum.series.label}, no data`
          : `${datum.series.label}, from ${format(low)} to ${format(high)}`;
      }
      case "marker":
        return [datum.marker.title, timeOfDayLabel(datum.marker.at, clock), datum.marker.by]
          .filter(Boolean)
          .join(", ");
    }
  };

  const zoomTo = (range: TimeRange) => {
    const pad = (range.to - range.from) * 0.08;
    sync.setView({ from: range.from - pad, to: range.to + pad });
  };

  const csv = (each: LineSeries) => seriesCsv(each.values, start, step);
  const actions = (datum: LinesDatum): ReadonlyArray<Action> => [
    ...(datumActions?.(datum) ?? []),
    ...ownActions(datum),
  ];
  const ownActions = (datum: LinesDatum): ReadonlyArray<Action> => {
    if (datum.kind === "marker") {
      const { marker } = datum;
      return [
        zoomToAction(() => zoomTo(markerRange(marker))),
        copyAction("its name", marker.title),
      ];
    }
    if (datum.kind === "moment") {
      return [];
    }
    const own = datum.series;
    return [
      {
        group: "primary",
        label: "Show only this",
        icon: EyeIcon,
        onSelect: () =>
          setHidden(new Set(series.filter((each) => each.id !== own.id).map((each) => each.id))),
      },
      ...(visible.length > 1
        ? [
            {
              group: "other" as const,
              label: "Hide this",
              icon: EyeSlashIcon,
              onSelect: () => setHidden(new Set([...hidden, own.id])),
            },
          ]
        : []),
      copyAction("this series as CSV", csv(own)),
    ];
  };

  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: stacked ? "Overlay series" : "Stack series",
      icon: stacked ? LineSegmentsIcon : StackIcon,
      onSelect: () => setMode(stacked ? "overlaid" : "stacked"),
    },
    {
      group: "other",
      label: shape === "area" ? "Show as lines" : "Show as areas",
      icon: shape === "area" ? ChartLineUpIcon : SquareHalfBottomIcon,
      onSelect: () => setShape(shape === "area" ? "line" : "area"),
    },
    ...(markers.length > 0
      ? [
          {
            group: "other" as const,
            label: showMarkers ? "Hide markers" : "Show markers",
            icon: RocketLaunchIcon,
            onSelect: () => setShowMarkers(!showMarkers),
          },
        ]
      : []),
    ...(hidden.size > 0
      ? [
          {
            group: "other" as const,
            label: "Show every series",
            icon: EyeIcon,
            onSelect: () => setHidden(new Set()),
          },
        ]
      : []),
    {
      group: "copy",
      label: "Copy values as CSV",
      icon: CopyIcon,
      copy: visible.map(csv).join("\n\n"),
    },
  ];

  const onSelect = (datum: LinesDatum | null) => {
    props.onSelect?.(datum);
    if (datum?.kind === "marker") {
      sync.setSelection(markerRange(datum.marker));
      return;
    }
    setSelected(datum?.kind === "series" ? datum.id : null);
  };

  const onActivate = (datum: LinesDatum) => {
    if (datum.kind === "marker") {
      zoomTo(markerRange(datum.marker));
    } else if (datum.kind === "moment") {
      // Enter on a moment zooms in around it.
      const at = start + datum.index * step;
      const span = (sync.view.to - sync.view.from) / 4;
      sync.setView({ from: at - span, to: at + span });
    }
  };

  const pointWords = (which: SeriesPoint) =>
    `${which.label ? `${which.label} ` : ""}${format(which.value)} at ${time(which.index)}`;
  const extremes = seriesExtremes(visible, stacked);
  const range = timeRangeLabel(full.from, full.to, clock);
  const summary = extremes
    ? `${visible.length} of ${series.length} series ${stacked ? "stacked" : "overlaid"}, ${range}. ${
        stacked ? "Total highest" : "Highest"
      }: ${pointWords(extremes.high)}. Lowest: ${pointWords(extremes.low)}.`
    : `No series shown, ${range}.`;

  // A dot on each line at the cursor.
  const overlay = (
    ctx: CanvasRenderingContext2D,
    transform: ChartTransform,
    theme: ChartTheme,
    cursor: number | null,
  ) => {
    const cursorPoint = pointUnder(cursor);
    if (cursorPoint !== null) {
      const x = transform.x(start + cursorPoint * step);
      drawCursorDots(
        ctx,
        theme,
        visible.flatMap((each) => {
          const value = bands.get(each.id)?.[cursorPoint]?.[1];
          return value === undefined || (each.values[cursorPoint] ?? null) === null
            ? []
            : [{ x, y: transform.y(value), paint: each.color }];
        }),
      );
    }
  };

  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      {namesAtEnds ? null : (
        <ChartLegend
          align="start"
          items={series.map((each) => ({
            id: each.id,
            label: each.label,
            color: paintCss(each.color),
          }))}
          hidden={hidden}
          onToggle={(next) => {
            setHidden(next);
            if (selected && next.has(selected.replace(/^series:/, ""))) {
              setSelected(null);
            }
          }}
        />
      )}
      <Stack gap={0}>
        <Chart<LinesDatum>
          label={`${named.label}, in ${unit}`}
          summary={summary}
          height={height}
          x={{
            domain: [full.from, full.to],
            spec: { type: "time" },
            zoom: true,
            grid: !namesAtEnds,
          }}
          // Values along the left, over the lines, so a line never crosses one out.
          y={{
            domain: [0, fullTop],
            spec: { type: "linear", ticks, format },
            labels: namesAtEnds ? 0 : "inside",
            grid: !namesAtEnds,
          }}
          view={{ y: yView }}
          detail={() => top}
          layout={layout}
          describe={describe}
          tooltip={tooltip}
          actions={actions}
          chartActions={chartActions}
          link={(datum) =>
            datum.kind === "marker"
              ? {
                  kind: "event",
                  id: datum.marker.id,
                  label: datum.marker.title,
                  at: datum.marker.at,
                }
              : datum.kind === "series"
                ? { kind: "cell", id: datum.series.id, label: datum.series.label }
                : timeLink(time(datum.index), {
                    from: start + datum.index * step,
                    to: start + (datum.index + 1) * step,
                  })
          }
          selected={selected}
          onSelect={onSelect}
          onActivate={onActivate}
          navigate={(datum, direction) => {
            // Up from a moment reaches the markers over it, which step between themselves.
            const marked =
              datum.kind === "series"
                ? undefined
                : timeMarkerKeyStep(
                    showMarkers ? markers : [],
                    datum.kind === "marker"
                      ? { marker: datum.marker.id }
                      : { at: start + datum.index * step },
                    direction,
                  );
            if (marked !== undefined) {
              return marked === null
                ? null
                : "marker" in marked
                  ? `marker:${marked.marker}`
                  : `moment:${pointAt(marked.at, start, step, count)}`;
            }
            return navigateLines(
              datum,
              direction,
              visible,
              pointUnder(sync.cursor.get()) ??
                pointAt((view.from + view.to) / 2, start, step, count),
            );
          }}
          overlay={overlay}
        >
          {(transform) =>
            notes
              .filter((note) => note.at >= view.from && note.at <= view.to)
              .map((note) => (
                <Group
                  key={note.id}
                  gap={4}
                  wrap="nowrap"
                  style={{
                    position: "absolute",
                    top: 2,
                    left: transform.x(note.at),
                    transform: "translateX(-50%)",
                    pointerEvents: "none",
                    padding: "0 4px",
                    background: "var(--graffiti-chart-panel)",
                    borderRadius: "var(--mantine-radius-xs)",
                  }}
                >
                  <NoteIcon size={12} color="var(--graffiti-chart-axis)" aria-label={note.label} />
                  {/* On a phone a note is its icon alone, so labels never collide. */}
                  {transform.width >= 640 ? (
                    <Text
                      fz="var(--graffiti-chart-font-size)"
                      c="dimmed"
                      style={{ whiteSpace: "nowrap" }}
                    >
                      {note.label}
                    </Text>
                  ) : null}
                </Group>
              ))
          }
        </Chart>
        <TimeAxis />
      </Stack>
    </ChartCardOrBare>
  );
}

/**
 * Where the arrow keys go besides the crosshair's moment to moment: up and down between the series
 * (up climbs the stack), and from a series back to a moment.
 */
function navigateLines(
  datum: LinesDatum,
  direction: "left" | "right" | "up" | "down",
  visible: ReadonlyArray<LineSeries>,
  /** Where a series goes back to the moments: the one under the cursor, or in the middle. */
  moment: number,
): string | null {
  const vertical = direction === "up" || direction === "down";
  if (datum.kind === "moment") {
    // Left and right step through the moments on their own.
    if (!vertical) {
      return null;
    }
    const first = direction === "up" ? visible[0] : visible.at(-1);
    return first ? `series:${first.id}` : null;
  }
  if (datum.kind === "series" && vertical) {
    const at = visible.findIndex((each) => each.id === datum.series.id);
    const next = visible[(at + (direction === "up" ? 1 : -1) + visible.length) % visible.length];
    return next ? `series:${next.id}` : null;
  }
  return `moment:${moment}`;
}
