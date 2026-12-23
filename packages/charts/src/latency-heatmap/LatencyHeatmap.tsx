import { dateText, timeOfDayLabel } from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Stack, Text, useMatches } from "@mantine/core";
import { ArrowsDownUpIcon, GridFourIcon } from "@phosphor-icons/react";
import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import type { ChartColorByOption } from "../core/actions.ts";
import { logSpace } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame } from "../core/Chart.tsx";
import { formatCount, formatElapsed } from "../core/format.ts";
import { timeLink } from "../core/link.tsx";
import { DIFF_STEPS, HEAT_STEPS, paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { useScopedTime } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import {
  EMPTY_CELL,
  bucketRange,
  cellChange,
  cellSteps,
  heatAmount,
  heatmapExtremes,
  heatmapPeak,
} from "./heatmap.ts";
import type { LatencyColumn, LatencyHeatmapColorBy } from "./heatmap.ts";

export type { LatencyColumn, LatencyHeatmapColorBy } from "./heatmap.ts";

/** One cell: a column's bucket, and how many requests it holds. */
export interface LatencyCell {
  /** `<column>:<bucket>`, as `selected` takes it. */
  readonly id: string;
  readonly column: number;
  readonly bucket: number;
  /** When its column starts and ends. */
  readonly from: number;
  readonly to: number;
  readonly count: number;
}

/** The Color by choices, for the chart's menu and its card's. */
export const LATENCY_HEATMAP_COLOR_BY: ReadonlyArray<ChartColorByOption<LatencyHeatmapColorBy>> = [
  { value: "count", label: "Requests", icon: GridFourIcon },
  { value: "change", label: "Change from an hour before", icon: ArrowsDownUpIcon },
];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type LatencyHeatmapProps = ChartCardOrLabel & {
  /** One column per step of time, each with a count per bucket, oldest first. */
  columns: ReadonlyArray<LatencyColumn>;
  /** How long a column spans, in milliseconds. */
  step: number;
  /** Bucket edges in milliseconds, one more than each column's counts (`logBuckets` makes them). */
  bounds: ReadonlyArray<number>;
  height?: number | undefined;
  colorBy?: LatencyHeatmapColorBy | undefined;
  /** Draws the time axis over the heatmap; leave it off under a shared `TimeAxis`. */
  axis?: boolean | undefined;
  /** A cell's own items, before the chart's. */
  actions?: ((cell: LatencyCell) => ReadonlyArray<Action>) | undefined;
  /** The menu over the chart, also in its card's ⋯: Color by, usually. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
  /** The selected cell's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((cell: LatencyCell | null) => void) | undefined;
};

/**
 * Every column's requests sorted into latency buckets on a log scale, one hue from none to most, so
 * a second cluster of slow requests shows where a percentile line would only drift. Colored by
 * change, it shows what moved since an hour before. It joins the `TimeSync` around it, or keeps
 * its own.
 */
export function LatencyHeatmap(props: LatencyHeatmapProps): ReactElement {
  const { columns, step } = props;
  const from = columns[0]?.at ?? 0;
  const to = (columns.at(-1)?.at ?? from) + step;
  const full = useMemo(() => ({ from, to }), [from, to]);
  return (
    <TimeScope full={full}>
      <HeatmapBody {...props} />
    </TimeScope>
  );
}

function HeatmapBody({
  columns,
  step,
  bounds,
  height = 192,
  colorBy = "count",
  axis = true,
  actions: cellActions,
  chartActions,
  selected,
  initialSelected,
  onSelect,
  ...props
}: LatencyHeatmapProps): ReactElement {
  const named = resolveChartCard(props, { icon: GridFourIcon, color: "orange" });
  const clock = useTimeClock();
  const time = useScopedTime();
  const gutter = useMatches({ base: 96, sm: 132 });
  const buckets = bounds.length - 1;
  const back = Math.max(1, Math.round(HOUR / step));
  const from = columns[0]?.at ?? 0;
  const to = (columns.at(-1)?.at ?? from) + step;
  const low = logSpace(bounds[0] ?? 1);
  const high = logSpace(bounds.at(-1) ?? 10);
  const peak = useMemo(() => heatmapPeak(columns), [columns]);
  const steps = useMemo(
    () => cellSteps(columns, buckets, colorBy, back),
    [columns, buckets, colorBy, back],
  );
  const when = (at: number) => columnLabel(at, to - from, clock);

  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<LatencyCell>> => {
      const edges = bounds.map((bound) => logSpace(bound));
      const filled = (column: number, bucket: number) =>
        column >= 0 &&
        column < columns.length &&
        bucket >= 0 &&
        bucket < buckets &&
        (steps[column * buckets + bucket] ?? EMPTY_CELL) !== EMPTY_CELL;
      const cellId = (column: number, bucket: number) => `${column}:${bucket}`;
      const cellOf = (id: string): readonly [number, number] | null => {
        const [column, bucket] = id.split(":").map(Number);
        return column !== undefined && bucket !== undefined && filled(column, bucket)
          ? [column, bucket]
          : null;
      };
      // The first column ending after a moment, found by halving, so a gap in the columns stays
      // a gap rather than shifting every column after it.
      const firstEndingAfter = (at: number) => {
        let lowest = 0;
        let highest = columns.length;
        while (lowest < highest) {
          const middle = (lowest + highest) >> 1;
          if ((columns[middle]?.at ?? 0) + step > at) {
            highest = middle;
          } else {
            lowest = middle + 1;
          }
        }
        return lowest;
      };
      const columnAt = (at: number) => {
        const index = firstEndingAfter(at);
        return (columns[index]?.at ?? Infinity) <= at ? index : -1;
      };
      const cellAt = (id: string): LatencyCell | undefined => {
        const cell = cellOf(id);
        const column = cell ? columns[cell[0]] : undefined;
        return cell && column
          ? {
              id,
              column: cell[0],
              bucket: cell[1],
              from: column.at,
              to: column.at + step,
              count: column.counts[cell[1]] ?? 0,
            }
          : undefined;
      };
      const bucketAt = (value: number) =>
        edges.findIndex((edge, index) => value >= edge && value < (edges[index + 1] ?? -Infinity));
      // The next filled cell from a cell along its row or its column.
      const scan = (column: number, bucket: number, dc: number, db: number) => {
        for (
          let c = column + dc, b = bucket + db;
          c >= 0 && c < columns.length && b >= 0 && b < buckets;
          c += dc, b += db
        ) {
          if (filled(c, b)) {
            return cellId(c, b);
          }
        }
        return null;
      };
      // Every cell drawn in one pass in whole pixels, so neighbors meet without a seam, and found
      // under the pointer by its column and bucket rather than one mark each.
      const cells: ChartMark<LatencyCell> = {
        kind: "indexed",
        layer: "back",
        box: { x: from, y: low, w: to - from, h: high - low },
        draw(ctx, t, theme) {
          // The scale's colors, resolved once a pass; cells hold their step on it.
          const middle = (DIFF_STEPS - 1) / 2;
          const paints = Array.from({ length: Math.max(HEAT_STEPS, DIFF_STEPS) }, (_, index) =>
            theme.paint(
              colorBy === "count"
                ? { heat: index / (HEAT_STEPS - 1) }
                : { diff: (index - middle) / middle },
            ),
          );
          const empty = theme.paint("empty");
          const gap = theme.gap;
          const end = t.invertX(t.width);
          const tops = edges.map((edge) => Math.round(t.y(edge)));
          for (
            let index = firstEndingAfter(t.invertX(0));
            index < columns.length && (columns[index]?.at ?? 0) <= end;
            index += 1
          ) {
            const at = columns[index]?.at ?? 0;
            const x = Math.round(t.x(at));
            const w = Math.max(1, Math.round(t.x(at + step)) - x);
            // A hair of gap between cells once they're wide or tall enough to keep it.
            const cellW = w > 4 * gap + 3 ? w - gap : w;
            for (let bucket = 0; bucket < buckets; bucket += 1) {
              const top = tops[bucket + 1] ?? 0;
              const bottom = tops[bucket] ?? 0;
              const cellH = bottom - top - (bottom - top > 8 ? gap : 0);
              const value = steps[index * buckets + bucket] ?? EMPTY_CELL;
              ctx.fillStyle = value === EMPTY_CELL ? empty : (paints[value] ?? empty);
              ctx.fillRect(x, top, cellW, cellH);
            }
          }
        },
        partAt(px, py, t) {
          const column = columnAt(t.invertX(px));
          const bucket = bucketAt(t.invertY(py));
          return filled(column, bucket) ? cellId(column, bucket) : null;
        },
        datumOf: cellAt,
        boxOf(id) {
          const cell = cellOf(id);
          const at = cell ? columns[cell[0]]?.at : undefined;
          if (!cell || at === undefined) {
            return null;
          }
          const y = edges[cell[1]] ?? 0;
          return { x: at, w: step, y, h: (edges[cell[1] + 1] ?? y) - y };
        },
        first() {
          for (let column = 0; column < columns.length; column += 1) {
            const found = scan(column, -1, 0, 1);
            if (found !== null) {
              return found;
            }
          }
          return null;
        },
        next(id, direction) {
          const cell = cellOf(id);
          if (!cell) {
            return null;
          }
          const [column, bucket] = cell;
          return direction === "left"
            ? scan(column, bucket, -1, 0)
            : direction === "right"
              ? scan(column, bucket, 1, 0)
              : direction === "up"
                ? scan(column, bucket, 0, 1)
                : scan(column, bucket, 0, -1);
        },
        each(visit) {
          for (let column = 0; column < columns.length; column += 1) {
            for (let bucket = 0; bucket < buckets; bucket += 1) {
              const id = cellId(column, bucket);
              const datum = filled(column, bucket) ? cellAt(id) : undefined;
              if (datum) {
                visit(id, datum);
              }
            }
          }
        },
      };
      return [cells];
    },
    [bounds, columns, buckets, steps, colorBy, from, to, low, high, step],
  );

  const extremes = useMemo(() => heatmapExtremes(columns, buckets), [columns, buckets]);
  const summary = `${formatCount(extremes.total, clock.region)} requests from ${when(from)} to ${when(to)}, taking from ${formatElapsed(bounds[extremes.fastest] ?? 0)} to ${formatElapsed(bounds[extremes.slowest + 1] ?? 0)}; most took ${bucketRange(bounds, extremes.busiest)}.`;

  const describe = (cell: LatencyCell) =>
    `${when(cell.from)}, ${bucketRange(bounds, cell.bucket)}: ${formatCount(cell.count, clock.region)} requests`;

  const tooltip = (cell: LatencyCell) => {
    const items: Array<ChartTooltipItem> = [
      {
        id: "count",
        label: bucketRange(bounds, cell.bucket),
        value: formatCount(cell.count, clock.region),
        color: paintCss({ heat: heatAmount(cell.count, peak) }),
      },
    ];
    const change = cellChange(columns, cell.column, cell.bucket, back);
    if (colorBy === "change" && change !== undefined) {
      items.push({
        id: "change",
        label: "From an hour before",
        value: `${change > 0 ? "+" : ""}${Math.round(change * 100)}%`,
        color: paintCss({ diff: change }),
      });
    }
    return { label: when(cell.from), items };
  };

  const actions = (cell: LatencyCell): ReadonlyArray<Action> => [
    ...(cellActions?.(cell) ?? []),
    zoomToAction(
      () => time.setView({ from: cell.from - 15 * step, to: cell.to + 15 * step }),
      "Zoom in here",
    ),
    copyAction("count", describe(cell)),
  ];

  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      <Stack gap="xs">
        {axis ? (
          <Box style={{ paddingLeft: gutter }}>
            <TimeAxis />
          </Box>
        ) : null}
        <Box style={{ position: "relative" }}>
          <Chart<LatencyCell>
            label={named.label}
            summary={summary}
            height={height}
            x={{ domain: [from, to], spec: { type: "time" }, zoom: true }}
            y={{
              domain: [low, high],
              // The top edge goes unlabeled, so the gutter's heading has room beside it.
              spec: {
                type: "log",
                format: (ms) => (logSpace(ms) >= high - 1e-6 ? "" : formatElapsed(ms)),
              },
              labels: gutter,
            }}
            layout={layout}
            describe={describe}
            tooltip={tooltip}
            actions={actions}
            chartActions={chartActions}
            link={(cell) => timeLink(describe(cell), { from: cell.from, to: cell.to })}
            selected={selected}
            initialSelected={initialSelected}
            onSelect={(cell) => {
              time.setSelection(cell ? { from: cell.from, to: cell.to } : null);
              onSelect?.(cell);
            }}
            style={{ cursor: "crosshair" }}
          />
          <Text
            fz="xs"
            fw={600}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              pointerEvents: "none",
              userSelect: "none",
            }}
          >
            Requests
          </Text>
        </Box>
        <Box style={{ paddingLeft: gutter }}>
          <ChartLegend
            align="start"
            ramp={
              colorBy === "change"
                ? { scale: "diff", from: "Fewer", to: "More than an hour before" }
                : { scale: "heat", empty: true, from: "None", to: "More requests" }
            }
          />
        </Box>
      </Stack>
    </ChartCardOrBare>
  );
}

/** A column's time: the time of day within a day, with the date beyond one. */
function columnLabel(at: number, span: number, clock: Clock): string {
  const time = timeOfDayLabel(at, clock);
  return span > DAY ? `${dateText(at, clock)}, ${time}` : time;
}
