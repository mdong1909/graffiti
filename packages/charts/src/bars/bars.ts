import { valueExtent } from "../internal/scale.ts";

/** How a bar chart lays out its series: side by side, on top of each other, or as rows. */
export type BarLayout = "grouped" | "stacked" | "horizontal";

/** The order categories are shown in. */
export type BarSort = "given" | "largest" | "smallest";

/** Which end of a bar is rounded: the free end, never where it meets the axis. */
export type BarEnd = "top" | "right" | "none";

/** One series' values for a bar geometry, one per category. */
export interface BarValues {
  readonly id: string;
  readonly values: ReadonlyArray<number>;
}

/** Which bar: a category and a series. */
export interface BarKey {
  readonly category: number;
  readonly series: string;
}

/**
 * One bar in data space, where each category's band is 1 wide: across the band and up the values
 * for a column, along the values and down the band for a row.
 */
export interface BarBox extends BarKey {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly end: BarEnd;
  readonly value: number;
}

/**
 * The categories in the order shown: as given, or by their total across the series shown (or by
 * one series' value), largest or smallest first.
 */
export function barOrder(
  count: number,
  series: ReadonlyArray<BarValues>,
  sort: BarSort,
  by: string | null,
): Array<number> {
  const weight = (category: number) =>
    by
      ? (series.find((each) => each.id === by)?.values[category] ?? 0)
      : series.reduce((sum, each) => sum + (each.values[category] ?? 0), 0);
  const order = Array.from({ length: count }, (_, index) => index);
  if (sort !== "given") {
    order.sort((a, b) => (sort === "largest" ? weight(b) - weight(a) : weight(a) - weight(b)));
  }
  return order;
}

/** The tallest a category's bars reach: its total when stacked, else its largest bar. */
export function barPeak(
  order: ReadonlyArray<number>,
  series: ReadonlyArray<BarValues>,
  stacked: boolean,
): number {
  let peak = 0;
  for (const category of order) {
    const values = series.map((each) => each.values[category] ?? 0);
    peak = Math.max(
      peak,
      stacked ? values.reduce((a, b) => a + b, 0) : Math.max(0, valueExtent(values)[1]),
    );
  }
  return peak;
}

/** Sizes, in pixels, of a bar chart's parts. */
export const BAR_SIZES = {
  /** The vertical plot's height, under which category names sit. */
  plot: 200,
  /** Room under the vertical plot for the category names. */
  axis: 22,
  /** A horizontal bar's row. */
  row: 26,
  /** Room for the names left of horizontal bars. */
  labels: 240,
  /** Room right of the longest horizontal bar for its value. */
  value: 56,
  /** Room left of vertical bars so tick labels never sit on a bar. */
  gutter: 40,
  /** Room over the tallest vertical bar for its value. */
  headroom: 10,
} as const satisfies Record<string, number>;

/**
 * Every bar's box in data space, so drawing, the pointer, and the keys read the same list. Sizes
 * that shouldn't scale are in pixels: `band` is a category's band and `unit` a value's length, in
 * pixels. Grouped bars share their category's slot, at most 18 pixels each with 4 between;
 * stacked ones are one column of at most 36 with a pixel between parts; horizontal ones split
 * their row, 4 pixels in from its edges.
 */
export function barBoxes({
  layout,
  order,
  series,
  band,
  unit,
}: {
  layout: BarLayout;
  order: ReadonlyArray<number>;
  series: ReadonlyArray<BarValues>;
  band: number;
  unit: number;
}): Array<BarBox> {
  const boxes: Array<BarBox> = [];
  const count = Math.max(1, series.length);
  const px = (pixels: number) => pixels / band;
  if (layout === "horizontal") {
    // However many series share a row, none reaches the next.
    const thick = (band - 8) / count;
    order.forEach((category, row) => {
      series.forEach((each, index) => {
        const value = each.values[category] ?? 0;
        boxes.push({
          category,
          series: each.id,
          x: 0,
          y: row + px(4 + index * thick),
          w: value,
          h: px(count > 1 ? thick - 1 : thick),
          end: "right",
          value,
        });
      });
    });
    return boxes;
  }
  const inner = Math.min(band * 0.72, layout === "grouped" ? 18 * count + 4 * (count - 1) : 36);
  const gap = 1 / unit;
  order.forEach((category, slot) => {
    const left = slot + px((band - inner) / 2);
    let floor = 0;
    series.forEach((each, index) => {
      const value = each.values[category] ?? 0;
      if (layout === "stacked") {
        boxes.push({
          category,
          series: each.id,
          x: left,
          y: floor + gap,
          w: px(inner),
          h: Math.max(0, value - gap),
          end: index === series.length - 1 ? "top" : "none",
          value,
        });
        floor += value;
      } else {
        const w = (inner - 4 * (count - 1)) / count;
        boxes.push({
          category,
          series: each.id,
          x: left + px(index * (w + 4)),
          y: 0,
          w: px(w),
          h: value,
          end: "top",
          value,
        });
      }
    });
  });
  return boxes;
}

/**
 * The bar the arrow keys go to from one: across the categories in their shown order, or along the
 * series within one. Across is left and right for vertical bars and up and down for rows.
 */
export function barStep(
  from: BarKey,
  direction: "left" | "right" | "up" | "down",
  layout: BarLayout,
  order: ReadonlyArray<number>,
  series: ReadonlyArray<{ readonly id: string }>,
): BarKey | null {
  const rows = layout === "horizontal";
  const across = rows
    ? direction === "up" || direction === "down"
    : direction === "left" || direction === "right";
  const back = direction === "left" || direction === "up";
  if (across) {
    const next = order[order.indexOf(from.category) + (back ? -1 : 1)];
    return next === undefined ? null : { category: next, series: from.series };
  }
  // Up a vertical stack climbs it, the way it's drawn; down a row's bars reads them in order.
  const at = series.findIndex((each) => each.id === from.series);
  const forward = rows ? !back : layout === "stacked" ? direction === "up" : !back;
  const next = series[at + (forward ? 1 : -1)];
  return next ? { category: from.category, series: next.id } : null;
}
