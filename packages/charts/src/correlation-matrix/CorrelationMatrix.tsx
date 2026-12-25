import { numberFormats } from "@graffiti/shared/format/format.js";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { dateText, timeOfDayLabel } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { SimpleGrid } from "@mantine/core";
import {
  ChartScatterIcon,
  GridNineIcon,
  ListNumbersIcon,
  TreeStructureIcon,
  TriangleIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction } from "../core/actions.ts";
import type { ChartCategorySpec } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { useElementWidth } from "../core/internal/canvas.ts";
import { categoryBand } from "../core/internal/category.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import { inkOn, paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import type { ScatterEvent } from "../scatter/scatter.ts";
import { Scatter } from "../scatter/Scatter.tsx";
import type { ScatterColoring } from "../scatter/Scatter.tsx";
import {
  clusterOrder,
  correlationMatrix,
  correlationStrength,
  correlationText,
  matrixCells,
  strongestPairs,
} from "./correlation.ts";
import type { CorrelationMetric, CorrelationPair, CorrelationTriangle } from "./correlation.ts";

export type { CorrelationMetric, CorrelationPair, CorrelationTriangle } from "./correlation.ts";

/** One sample of a pair, as the pair's scatter draws it: when it was taken, and its index in `times`. */
export interface CorrelationSample extends ScatterEvent {
  readonly index: number;
}

/** How the metrics are ordered: as the page gives them, or with the ones that move together side by side. */
export type CorrelationOrder = "given" | "cluster";

export type CorrelationMatrixProps = ChartCardOrLabel & {
  /** The metrics, each with one value per sample. */
  metrics: ReadonlyArray<CorrelationMetric>;
  /** When each sample was taken, in the order of every metric's values. */
  times: ReadonlyArray<number>;
  /** What one sample is, in words: "sample", "minute". */
  noun?: string | undefined;
  /** How the metrics start out ordered; the menu switches. */
  initialOrder?: CorrelationOrder | undefined;
  /** Whether it starts as the full matrix or its lower triangle; the menu switches. */
  initialTriangle?: CorrelationTriangle | undefined;
  /** Ways to color the pair's scatter; one color for every sample when left out. */
  colorBy?: ReadonlyArray<ScatterColoring<CorrelationSample>> | undefined;
  /** A pair's own menu items, before the chart's: "Open both on a dashboard". */
  actions?: ((cell: CorrelationCell) => ReadonlyArray<Action>) | undefined;
  /**
   * The pair whose scatter shows, by its cell's id, when the caller keeps it; the chart keeps its
   * own otherwise. With none, the strongest pair shows.
   */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((cell: CorrelationCell | null) => void) | undefined;
};

/**
 * A cell someone points at: the pair, and its two metrics as its column (x) and row (y). Its `id`
 * is the row's metric's id and the column's, `"p99|cpu"`, as `selected` takes it.
 */
export interface CorrelationCell extends CorrelationPair {
  readonly id: string;
  readonly x: CorrelationMetric;
  readonly y: CorrelationMetric;
}

const NAMES = 132;
const PHONE_NAMES = 96;
const PHONE = 520;
const HEADER = 76;
/** Room at the right for the last columns' slanted names. */
const TAIL = 48;
const MAX_CELL = 44;
/** The narrowest cell that still shows its value. */
const LABELED_CELL = 28;
const RADIUS = 3;
const PAIR_HEIGHT = 322;

/** A cell's mark id: its row's metric and its column's. */
function cellKey(row: CorrelationMetric, column: CorrelationMetric): string {
  return `${row.id}|${column.id}`;
}

/** How two metrics move together, in words for a tooltip and screen readers. */
function movement(r: number): string {
  const strength = correlationStrength(r);
  if (strength === "none") {
    return "no correlation";
  }
  return `${strength}, ${r > 0 ? "rising together" : "one rises as the other falls"}`;
}

/**
 * Metrics against metrics: each cell colored on a diverging scale from −1 (blue, one falls as the
 * other rises) through 0 to 1 (red, they rise together), with its value. The menu orders the
 * metrics by clustering, so the ones that move together sit side by side, and shows only the lower
 * triangle. Selecting a cell shows that pair's samples as a scatter beside it.
 */
export function CorrelationMatrix({
  metrics,
  times,
  noun = "sample",
  initialOrder = "given",
  initialTriangle = "full",
  colorBy,
  actions,
  selected: selectedProp,
  initialSelected,
  onSelect,
  ...props
}: CorrelationMatrixProps): ReactElement {
  const named = resolveChartCard(props, { icon: GridNineIcon, color: "grape" });
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const [box, width] = useElementWidth<HTMLDivElement>();
  const [ordering, setOrdering] = useState<CorrelationOrder>(initialOrder);
  const [triangle, setTriangle] = useState<CorrelationTriangle>(initialTriangle);

  const matrix = useMemo(() => correlationMatrix(metrics), [metrics]);
  const pairs = useMemo(() => strongestPairs(matrix), [matrix]);
  const order = useMemo(
    () => (ordering === "cluster" ? clusterOrder(matrix) : metrics.map((_, index) => index)),
    [ordering, matrix, metrics],
  );
  const placeOf = useMemo(() => new Map(order.map((metric, place) => [metric, place])), [order]);
  // The strongest pair shows until another is picked, so the scatter is never empty.
  const [pickedId, setPicked] = useChartSelection(selectedProp, initialSelected);
  const picked = useMemo(() => {
    const [row, column] = pickedId?.split("|") ?? [];
    const at = (id: string | undefined) => metrics.findIndex((metric) => metric.id === id);
    return at(row) >= 0 && at(column) >= 0 ? { row: at(row), column: at(column) } : null;
  }, [pickedId, metrics]);
  const pair = picked ?? (pairs[0] ? { row: pairs[0].row, column: pairs[0].column } : null);

  const n = metrics.length;
  // The lower triangle has no diagonal, so its first row and last column would be empty.
  const lower = triangle === "lower";
  const side = lower ? Math.max(1, n - 1) : n;
  const rowsShown = lower ? order.slice(1) : order;
  const columnsShown = lower ? order.slice(0, -1) : order;
  const phone = width > 0 && width < PHONE;
  const names = phone ? PHONE_NAMES : NAMES;
  const tail = phone ? TAIL / 2 : TAIL;
  const cell = width > 0 ? categoryBand(width - names - tail, side, 8, MAX_CELL) : MAX_CELL;
  const size = cell * side;

  // The pair as drawn: below the diagonal in the lower triangle, where its mirror isn't.
  const drawnPair = (row: number, column: number) =>
    triangle === "lower" && (placeOf.get(row) ?? 0) < (placeOf.get(column) ?? 0)
      ? { row: column, column: row }
      : { row, column };

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<CorrelationCell>> => {
      const cellPixels = frame.width / side;
      const labeled = cellPixels >= LABELED_CELL;
      const marks: Array<ChartMark<CorrelationCell>> = [];
      for (const { row, column, r, place } of matrixCells(matrix, order, triangle)) {
        const x = metrics[column];
        const y = metrics[row];
        if (!x || !y) {
          continue;
        }
        const y0 = lower ? place[1] - 1 : place[1];
        const base = { kind: "rect", x: place[0], y: y0, w: 1, h: 1, inset: 1 } as const;
        if (row === column) {
          // The diagonal is each metric with itself: always 1, so it stays quiet.
          marks.push({ ...base, radius: RADIUS, fill: "empty", fades: false });
          continue;
        }
        marks.push({
          ...base,
          id: cellKey(y, x),
          datum: { id: cellKey(y, x), row, column, r, x, y },
          radius: RADIUS,
          fill: Number.isFinite(r) ? { diff: r } : "empty",
          fades: false,
        });
        if (labeled) {
          // Drawn as text rather than the rect's label, which keeps a margin a small cell lacks.
          marks.push({
            kind: "text",
            x: place[0] + 0.5,
            y: y0 + 0.5,
            text: correlationText(r),
            align: "center",
            fill: inkOn({ diff: r }),
            weight: 500,
            size: cellPixels >= 38 ? 11 : 10,
            layer: "front",
          });
        }
      }
      return marks;
    },
    [matrix, order, triangle, metrics, side, lower],
  );

  const describe = (datum: CorrelationCell) =>
    `${datum.y.label} and ${datum.x.label}: ${correlationText(datum.r)}, ${movement(datum.r)}`;

  const tooltip = (datum: CorrelationCell): ChartTip => ({
    label: `${datum.y.label} and ${datum.x.label}`,
    items: [
      {
        id: "r",
        label: "Correlation",
        value: correlationText(datum.r),
        color: paintCss(Number.isFinite(datum.r) ? { diff: datum.r } : "empty"),
      },
      { id: "strength", label: movement(datum.r) },
    ],
  });

  const show = (datum: CorrelationCell | null) => {
    setPicked(datum?.id ?? null);
    onSelect?.(datum);
  };
  const cellActions = (datum: CorrelationCell): ReadonlyArray<Action> => [
    ...(actions?.(datum) ?? []),
    {
      group: "primary",
      label: "Show its scatter",
      icon: ChartScatterIcon,
      onSelect: () => show(datum),
    },
    copyAction("correlation", describe(datum)),
  ];
  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: ordering === "cluster" ? "Order as given" : "Order by clustering",
      icon: ordering === "cluster" ? ListNumbersIcon : TreeStructureIcon,
      onSelect: () => setOrdering(ordering === "cluster" ? "given" : "cluster"),
    },
    {
      group: "other",
      label: triangle === "lower" ? "Show full matrix" : "Show lower triangle",
      icon: triangle === "lower" ? GridNineIcon : TriangleIcon,
      onSelect: () => setTriangle(triangle === "lower" ? "full" : "lower"),
    },
  ];

  const strongest = pairs[0];
  const negative = pairs.find((each) => each.r < 0);
  const pairWords = (each: CorrelationPair) =>
    `${metrics[each.row]?.label ?? ""} and ${metrics[each.column]?.label ?? ""}, ${correlationText(each.r)}`;
  const summary = `${numbers.count(n, "metric")} over ${numbers.count(times.length, noun)}.${
    strongest ? ` Strongest: ${pairWords(strongest)}.` : ""
  }${negative && negative !== strongest ? ` Most negative: ${pairWords(negative)}.` : ""}`;

  const shown = pair ? drawnPair(pair.row, pair.column) : null;
  const shownRow = shown ? metrics[shown.row] : undefined;
  const shownColumn = shown ? metrics[shown.column] : undefined;
  const selected = shownRow && shownColumn ? cellKey(shownRow, shownColumn) : null;
  // Each name lights with the hovered cell's row and column, or the shown pair's.
  const metricNames = (shownMetrics: ReadonlyArray<number>) =>
    shownMetrics.map((metric) => ({
      id: metrics[metric]?.id ?? "",
      label: metrics[metric]?.label ?? "",
    }));
  const rowNames: ChartCategorySpec = {
    type: "category",
    categories: metricNames(rowsShown),
    of: (id) => id.split("|")[0] ?? null,
  };
  const columnNames: ChartCategorySpec = {
    type: "category",
    categories: metricNames(columnsShown),
    of: (id) => id.split("|")[1] ?? null,
    side: "top",
    rotate: true,
  };

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="var(--graffiti-section-gap)">
      <ChartCardOrBare card={named.card} actions={chartActions}>
        <ChartLegend
          align="start"
          ramp={{ scale: "diff", from: "−1, opposite", to: "1, together" }}
        />
        <div ref={box}>
          <Chart<CorrelationCell>
            label={named.label}
            summary={summary}
            width={names + size}
            height={size}
            x={{ domain: [0, side], spec: columnNames, labels: HEADER }}
            y={{ domain: [0, side], direction: "down", spec: rowNames, labels: names }}
            layout={layout}
            describe={describe}
            tooltip={tooltip}
            actions={cellActions}
            chartActions={chartActions}
            selected={selected}
            selectionFades={false}
            onSelect={show}
            onActivate={show}
          />
        </div>
      </ChartCardOrBare>
      {shownRow && shownColumn ? (
        <PairScatter
          key={selected}
          x={shownColumn}
          y={shownRow}
          r={matrix[shown?.row ?? 0]?.[shown?.column ?? 0] ?? Number.NaN}
          times={times}
          noun={noun}
          colorBy={colorBy}
          color={named.card?.color ?? "grape"}
          card={named.card !== null}
        />
      ) : null}
    </SimpleGrid>
  );
}

/** The selected pair's samples, one dot each: the column's metric across, the row's up. */
function PairScatter({
  x,
  y,
  r,
  times,
  noun,
  colorBy,
  color,
  card,
}: {
  x: CorrelationMetric;
  y: CorrelationMetric;
  r: number;
  times: ReadonlyArray<number>;
  noun: string;
  colorBy: ReadonlyArray<ScatterColoring<CorrelationSample>> | undefined;
  color: ToolColor | "gray";
  /** Drawn in a card of its own beside the matrix's, or bare beside a bare matrix. */
  card: boolean;
}): ReactElement {
  const clock = useTimeClock();
  const samples = useMemo(() => {
    const list: Array<CorrelationSample> = [];
    times.forEach((at, index) => {
      if (Number.isFinite(x.values[index]) && Number.isFinite(y.values[index])) {
        list.push({
          id: `${index}`,
          name: `${dateText(at, clock)}, ${timeOfDayLabel(at, clock)}`,
          at,
          ms: 0,
          index,
        });
      }
    });
    return list;
  }, [times, x, y, clock]);
  const format = (metric: CorrelationMetric) =>
    metric.format ?? ((value: number) => numberFormats(clock.region).number(value, { max: 2 }));
  const plot = useMemo(
    () => ({
      x: {
        label: x.label,
        value: (sample: CorrelationSample) => x.values[sample.index] ?? Number.NaN,
        format: format(x),
      },
      y: {
        label: y.label,
        value: (sample: CorrelationSample) => y.values[sample.index] ?? Number.NaN,
        format: format(y),
      },
    }),
    // `format` reads the metric and the region alone.
    [x, y, clock.region],
  );
  const title = `${y.label} against ${x.label}, ${correlationText(r)}`;
  const coloring = useMemo(
    (): ReadonlyArray<ScatterColoring<CorrelationSample>> =>
      colorBy ?? [
        {
          id: "samples",
          label: "Samples",
          icon: ChartScatterIcon,
          groups: [
            { id: "samples", label: `${noun.charAt(0).toUpperCase()}${noun.slice(1)}s`, color },
          ],
          groupOf: () => "samples",
        },
      ],
    [colorBy, noun, color],
  );
  return (
    <Scatter<CorrelationSample>
      {...(card ? { card: { title, icon: ChartScatterIcon, color } } : { label: title })}
      events={samples}
      range={{ from: times[0] ?? 0, to: times.at(-1) ?? 0 }}
      colorBy={coloring}
      noun={noun}
      plot={plot}
      height={PAIR_HEIGHT}
    />
  );
}
