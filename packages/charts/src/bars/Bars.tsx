import type { Action } from "@graffiti/ui/actions";
import {
  ArrowsDownUpIcon,
  ChartBarHorizontalIcon,
  ChartBarIcon,
  ColumnsIcon,
  EyeIcon,
  ListNumbersIcon,
  SortAscendingIcon,
  SortDescendingIcon,
  StackIcon,
  TextAaIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { copyAction } from "../core/actions.ts";
import { linearTicks, roundTop } from "../core/axes.ts";
import type { ChartCategorySpec } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartTip } from "../core/Chart.tsx";
import { useElementWidth } from "../core/internal/canvas.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import { useSameTop } from "../core/sameScale.tsx";
import type { ChartMark } from "../core/scene.ts";
import { BAR_SIZES, barBoxes, barOrder, barPeak, barStep } from "./bars.ts";
import type { BarEnd, BarKey, BarLayout, BarSort } from "./bars.ts";

/** One series of bars: a value per category, in the categories' order. */
export interface BarSeries {
  readonly id: string;
  readonly label: string;
  readonly color: ChartPaint;
  readonly values: ReadonlyArray<number>;
}

/** One bar: a series' value in a category, as `onSelect` and `actions` get it. */
export interface BarsDatum {
  /** The category's index and the series' id, `"2/read"`, as `selected` takes it. */
  readonly id: string;
  readonly series: BarSeries;
  readonly category: string;
  readonly value: number;
}

export type BarsProps = ChartCardOrLabel & {
  /** What each bar or group of bars is: a day, a project, a route. */
  categories: ReadonlyArray<string>;
  series: ReadonlyArray<BarSeries>;
  format: (value: number) => string;
  /** Grouped, stacked, or horizontal to start with; the menu switches it. */
  initialLayout?: BarLayout | undefined;
  /** The selected bar's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((bar: BarsDatum | null) => void) | undefined;
  /** A bar's own items, before the chart's (Show only this, Sort by this, Copy). */
  actions?: ((bar: BarsDatum) => ReadonlyArray<Action>) | undefined;
};

interface BarDatum extends BarKey {
  readonly value: number;
  readonly of: BarSeries;
}

/** A bar for the summary: its category, its series when there are several, and its value. */
interface RankedBar {
  readonly category: number;
  readonly label: string | null;
  readonly value: number;
}

const barId = (key: BarKey) => `${key.category}/${key.series}`;

const RADIUS = 3;
const TICK_ROOM = 8;
/** How many round steps a vertical plot splits into, so its top is a gridline too. */
const BAR_STEPS = 5;

/** A bar with squircle corners at its free end and square where it meets the axis. */
function barPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  end: BarEnd,
): void {
  const radius = Math.min(RADIUS, w / 2, h / 2);
  if (end === "none" || radius < 1) {
    ctx.rect(x, y, w, h);
    return;
  }
  const reach = radius * 1.28;
  const pull = radius * 0.18;
  if (end === "top") {
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + reach);
    ctx.bezierCurveTo(x, y + pull, x + pull, y, x + reach, y);
    ctx.lineTo(x + w - reach, y);
    ctx.bezierCurveTo(x + w - pull, y, x + w, y + pull, x + w, y + reach);
    ctx.lineTo(x + w, y + h);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w - reach, y);
    ctx.bezierCurveTo(x + w - pull, y, x + w, y + pull, x + w, y + reach);
    ctx.lineTo(x + w, y + h - reach);
    ctx.bezierCurveTo(x + w, y + h - pull, x + w - pull, y + h, x + w - reach, y + h);
    ctx.lineTo(x, y + h);
  }
  ctx.closePath();
}

const LAYOUTS = [
  { value: "grouped", label: "Grouped", icon: ChartBarIcon },
  { value: "stacked", label: "Stacked", icon: StackIcon },
  { value: "horizontal", label: "Horizontal", icon: ChartBarHorizontalIcon },
] as const satisfies ReadonlyArray<{ value: BarLayout; label: string; icon: Icon }>;

const SORTS = [
  { value: "given", label: "As given", icon: ListNumbersIcon },
  { value: "largest", label: "Largest first", icon: SortDescendingIcon },
  { value: "smallest", label: "Smallest first", icon: SortAscendingIcon },
] as const satisfies ReadonlyArray<{ value: BarSort; label: string; icon: Icon }>;

/**
 * Amounts compared across categories as one chart: grouped, stacked, or horizontal, switched from
 * its menu, sorted as given or by size, with values on the bars when asked. The legend hides a
 * series (Alt-click shows only it); a bar's menu shows only its series or sorts by it.
 */
export function Bars(props: BarsProps): ReactElement {
  const {
    categories,
    series,
    format,
    initialLayout = "grouped",
    selected,
    initialSelected,
    onSelect,
    actions: barActions,
  } = props;
  const named = resolveChartCard(props, { icon: ChartBarIcon, color: "blue" });
  const [box, width] = useElementWidth<HTMLDivElement>();
  const [layout, setLayout] = useState<BarLayout>(initialLayout);
  const [sort, setSort] = useState<BarSort>(initialLayout === "horizontal" ? "largest" : "given");
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [showValues, setShowValues] = useState(initialLayout === "horizontal");
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const visible = useMemo(() => series.filter((each) => !hidden.has(each.id)), [series, hidden]);
  const stacked = layout === "stacked";
  const rows = layout === "horizontal";
  const order = useMemo(
    () => barOrder(categories.length, visible, sort, sortBy),
    [categories.length, visible, sort, sortBy],
  );
  const peak = barPeak(order, visible, stacked);
  // Five or so round steps from zero, past the peak with a little room, each a gridline.
  const top = useSameTop(roundTop(peak * 1.05, BAR_STEPS));
  const ticks = useMemo(
    () => linearTicks([0, top], BAR_SIZES.plot, BAR_SIZES.plot / BAR_STEPS),
    [top],
  );
  const total = (category: number) =>
    visible.reduce((sum, each) => sum + (each.values[category] ?? 0), 0);

  // Bars keep their sizes in pixels at any width: a row is `BAR_SIZES.row` tall, and columns share
  // the width past a gutter for the gridlines' values, which is data space left of the first.
  const { plot, headroom, gutter, labels, value: valueRoom, row: rowHeight } = BAR_SIZES;
  const plotWidth = Math.max(1, rows ? width - labels : width - gutter);
  const band = rows ? rowHeight : plotWidth / Math.max(1, order.length);
  // How long one unit of value is in pixels: the top reaches the plot less room for values.
  const unit = rows ? Math.max(40, plotWidth - valueRoom) / top : (plot - headroom) / top;
  const before = rows ? 0 : gutter / band;
  // Room over a vertical plot for the top gridline's value, which sits above its line, and a
  // pixel under it, where the baseline's gridline is drawn.
  const height = rows ? order.length * rowHeight : plot + TICK_ROOM + 1;
  const names: ChartCategorySpec = {
    type: "category",
    categories: order.map((category) => ({
      id: String(category),
      label: categories[category] ?? "",
    })),
    // A bar's id starts with its category's index, which never holds a slash.
    of: (id) => id.split("/")[0] ?? null,
    font: rows ? "mono" : "ui",
  };

  const chartLayout = useCallback(
    (): ReadonlyArray<ChartMark<BarDatum>> => {
      const marks: Array<ChartMark<BarDatum>> = [];
      const byId = new Map(visible.map((each) => [each.id, each]));
      for (const box of barBoxes({ layout, order, series: visible, band, unit })) {
        const of = byId.get(box.series);
        if (!of) {
          continue;
        }
        const paint = of.color;
        marks.push({
          kind: "custom",
          id: barId(box),
          datum: { category: box.category, series: box.series, value: box.value, of },
          box,
          draw: (ctx, t, theme) => {
            // At least a pixel wide and half a pixel tall, from where the bar meets the axis.
            const left = t.x(box.x);
            const bottom = t.y(box.y + (rows ? box.h : 0));
            const w = Math.max(1, t.x(box.x + box.w) - left);
            const h = Math.max(0.5, Math.abs(t.y(box.y + box.h) - t.y(box.y)));
            ctx.beginPath();
            barPath(ctx, left, bottom - h, w, h, box.end);
            ctx.fillStyle = theme.paint(paint);
            ctx.fill();
          },
        });
        if (showValues && rows) {
          marks.push({
            kind: "text",
            x: box.x + box.w,
            y: box.y + box.h / 2,
            dx: 6,
            text: format(box.value),
            halo: true,
          });
        } else if (showValues && (layout === "grouped" || box.end === "top")) {
          marks.push({
            kind: "text",
            x: box.x + box.w / 2,
            y: box.y + box.h,
            dy: -9,
            align: "center",
            text: format(stacked ? total(box.category) : box.value),
            fill: "axis",
            halo: true,
          });
        }
      }
      return marks;
    },
    // `total` reads `visible`, which is listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, format, visible, layout, order, band, unit, showValues, stacked],
  );

  const seriesLabel = (id: string) => series.find((each) => each.id === id)?.label ?? id;
  const tooltip = (datum: BarDatum): ChartTip => {
    const items: Array<ChartTooltipItem> = visible.map((each) => ({
      id: each.id,
      label: each.label,
      value: format(each.values[datum.category] ?? 0),
      color: paintCss(each.color),
    }));
    if (stacked && visible.length > 1) {
      items.push({ id: "total", label: "Total", value: format(total(datum.category)) });
    }
    return { label: categories[datum.category] ?? "", items };
  };
  const describe = (datum: BarDatum) =>
    `${categories[datum.category] ?? ""}${series.length > 1 ? `, ${seriesLabel(datum.series)}` : ""}: ${format(datum.value)}`;

  const publicBar = (datum: BarDatum): BarsDatum => ({
    id: barId(datum),
    series: datum.of,
    category: categories[datum.category] ?? "",
    value: datum.value,
  });
  const actions = (datum: BarDatum): ReadonlyArray<Action> => [
    ...(barActions?.(publicBar(datum)) ?? []),
    ...(series.length > 1
      ? [
          {
            group: "primary" as const,
            label: "Show only this",
            icon: EyeIcon,
            onSelect: () =>
              setHidden(
                new Set(series.filter((each) => each.id !== datum.series).map((each) => each.id)),
              ),
          },
          {
            group: "other" as const,
            label: "Sort by this",
            icon: SortDescendingIcon,
            onSelect: () => {
              setSortBy(datum.series);
              setSort("largest");
            },
          },
        ]
      : []),
    copyAction(
      "value",
      `${categories[datum.category] ?? ""}\t${seriesLabel(datum.series)}\t${datum.value}`,
    ),
  ];

  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: "Layout",
      icon: ColumnsIcon,
      choices: LAYOUTS.map((choice) => ({
        label: choice.label,
        icon: choice.icon,
        current: layout === choice.value,
        onSelect: () => setLayout(choice.value),
      })),
    },
    {
      group: "other",
      label: "Sort",
      icon: ArrowsDownUpIcon,
      choices: SORTS.map((choice) => ({
        label: choice.label,
        icon: choice.icon,
        current: sort === choice.value && sortBy === null,
        onSelect: () => {
          setSort(choice.value);
          setSortBy(null);
        },
      })),
    },
    {
      group: "other",
      label: showValues ? "Hide values" : "Show values",
      icon: TextAaIcon,
      onSelect: () => setShowValues(!showValues),
    },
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
    copyAction(
      "as a table",
      [
        ["", ...series.map((each) => each.label)].join("\t"),
        ...categories.map((category, index) =>
          [category, ...series.map((each) => each.values[index] ?? 0)].join("\t"),
        ),
      ].join("\n"),
    ),
  ];

  const ranked = order
    .flatMap((category): Array<RankedBar> =>
      stacked
        ? [{ category, label: null, value: total(category) }]
        : visible.map((each) => ({
            category,
            label: each.label,
            value: each.values[category] ?? 0,
          })),
    )
    .sort((a, b) => b.value - a.value);
  const rankedWords = (bar: RankedBar | undefined) =>
    bar
      ? `${categories[bar.category] ?? ""}${bar.label && visible.length > 1 ? ` ${bar.label}` : ""} at ${format(bar.value)}`
      : "none";
  const summary = `${categories.length} categories${visible.length > 1 ? `, ${visible.length} series ${layout}` : ""}. Largest: ${rankedWords(ranked[0])}. Smallest: ${rankedWords(ranked.at(-1))}.`;

  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      {series.length > 1 ? (
        <ChartLegend
          align="start"
          items={series.map((each) => ({
            id: each.id,
            label: each.label,
            color: paintCss(each.color),
          }))}
          hidden={hidden}
          onToggle={setHidden}
        />
      ) : null}
      <div ref={box}>
        <Chart<BarDatum>
          label={named.label}
          summary={summary}
          width={width}
          height={height}
          x={
            rows
              ? { domain: [0, plotWidth / unit] }
              : { domain: [-before, order.length], spec: names, labels: BAR_SIZES.axis }
          }
          y={
            rows
              ? { domain: [0, order.length], direction: "down", spec: names, labels }
              : {
                  domain: [-1 / unit, (height - 1) / unit],
                  spec: { type: "linear", ticks, format },
                  labels: "inside",
                  grid: true,
                }
          }
          layout={chartLayout}
          describe={describe}
          tooltip={tooltip}
          actions={actions}
          chartActions={chartActions}
          selected={selected}
          initialSelected={initialSelected}
          onSelect={onSelect && ((datum) => onSelect(datum ? publicBar(datum) : null))}
          link={(datum) => ({
            kind: "cell",
            id: barId(datum),
            label: `${categories[datum.category] ?? ""}, ${seriesLabel(datum.series)}`,
          })}
          navigate={(datum, direction) => {
            const next = barStep(datum, direction, layout, order, visible);
            return next ? barId(next) : null;
          }}
        />
      </div>
    </ChartCardOrBare>
  );
}
