import "@graffiti/ui/theme/chart-colors.css";
import type { ChartAxisTick } from "../../core/axes.ts";

import classes from "./TimeChartAxis.module.css";

/** How big an axis label is, in pixels: the theme's xs. */
export const AXIS_FONT_SIZE = 12;

/** A canvas set to the axis font, read from the page once, and each label's width once measured. */
let measuring:
  | { context: CanvasRenderingContext2D | null; widths: Map<string, number> }
  | undefined;

/**
 * How wide `text` reads as an axis label, in pixels, for deciding which labels fit. Measured
 * in the page's font in the browser, each label once; outside one (a test), estimated from its
 * length.
 */
export function measureLabel(text: string): number {
  if (typeof document === "undefined") {
    return text.length * AXIS_FONT_SIZE * 0.6;
  }
  if (!measuring) {
    const context = document.createElement("canvas").getContext("2d");
    if (context) {
      context.font = `${AXIS_FONT_SIZE}px ${getComputedStyle(document.body).fontFamily}`;
    }
    measuring = { context, widths: new Map() };
  }
  let width = measuring.widths.get(text);
  if (width === undefined) {
    width = measuring.context?.measureText(text).width ?? text.length * AXIS_FONT_SIZE * 0.6;
    measuring.widths.set(text, width);
  }
  return width;
}

/** Labels under a plot whose bottom edge is at `y`, each centered on its spot. */
export function TimeChartAxisBottom({
  ticks,
  y,
}: {
  ticks: ReadonlyArray<ChartAxisTick>;
  y: number;
}) {
  return (
    <g className={classes.axis}>
      {ticks.map((tick) => (
        <text key={tick.at} x={tick.at} y={y + 18} dy="0.71em" textAnchor="middle">
          {tick.label}
        </text>
      ))}
    </g>
  );
}

/** Labels beside a plot, right-aligned to end at `x`, each centered on its gridline. */
export function TimeChartAxisLeft({
  ticks,
  x,
}: {
  ticks: ReadonlyArray<ChartAxisTick>;
  x: number;
}) {
  return (
    <g className={classes.axis}>
      {ticks.map((tick) => (
        <text key={tick.at} x={x} y={tick.at} dy="0.355em" textAnchor="end">
          {tick.label}
        </text>
      ))}
    </g>
  );
}

/** Gridlines across a plot from `left` to `right`, one at each `y`. */
export function TimeChartGrid({
  ys,
  left,
  right,
}: {
  ys: ReadonlyArray<number>;
  left: number;
  right: number;
}) {
  return (
    <g className={classes.grid}>
      {ys.map((y) => (
        <line key={y} x1={left} x2={right} y1={y} y2={y} />
      ))}
    </g>
  );
}
