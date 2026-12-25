import { inkOn, rowBarPaint } from "../paint.ts";
import type { ChartColor, ChartPaint } from "../paint.ts";
import type { ChartCustom, ChartMark } from "../scene.ts";
import { chartFont } from "./draw.ts";

/** How a bar in a row of time paints: its fill and outline, its edge on the critical path, and its label's ink. */
export interface TimelineBarColors {
  readonly fill: ChartPaint;
  readonly outline: ChartPaint | undefined;
  readonly edge: ChartPaint;
  readonly ink: ChartPaint;
}

/** The colors for a bar in a palette color, outlined as every row's bar is (`rowBarPaint`). */
export function timelineBarColors(color: ChartColor): TimelineBarColors {
  const { fill, stroke } = rowBarPaint(color);
  return { fill, outline: stroke, edge: { color, part: "edge" }, ink: inkOn(fill) };
}

/** The colors for a bar shaded by an amount from 0 to 1, which its fill alone says. */
export function timelineBarHeat(heat: number, edge: ChartPaint): TimelineBarColors {
  return { fill: { heat }, outline: undefined, edge, ink: inkOn({ heat }) };
}

/**
 * A row's bar on a time axis with its duration beside it, as a trace's spans and a pipeline's jobs
 * draw: outlined, or edged with a line along its foot on the critical path.
 */
export function timelineBar<D>({
  id,
  datum,
  from,
  to,
  top,
  height,
  text,
  colors,
  onPath,
  opacity,
  before,
}: {
  id: string;
  datum: D;
  /** The bar's extent on the x axis, in data space. */
  from: number;
  to: number;
  /** The bar's top and height, in data space. */
  top: number;
  height: number;
  /** How long it took. */
  text: string;
  colors: TimelineBarColors;
  onPath: boolean;
  opacity: number;
  /** Where the label goes when only the space before the bar has room, if not at its start. */
  before?: number | undefined;
}): ReadonlyArray<ChartMark<D>> {
  const extent = { x: from, w: to - from, minWidth: 2 };
  return [
    {
      ...extent,
      kind: "rect",
      id,
      datum,
      y: top,
      h: height,
      radius: 3,
      fill: colors.fill,
      stroke: onPath ? colors.edge : colors.outline,
      lineWidth: onPath ? 1.5 : 1,
      opacity,
      fades: false,
    },
    ...(onPath
      ? [
          {
            ...extent,
            kind: "rect",
            y: top + height - 3,
            h: 3,
            radius: 1.5,
            fill: { color: "grape" },
          } satisfies ChartMark<D>,
        ]
      : []),
    durationLabel({ text, from, to, top, height, ink: colors.ink, before, opacity }),
  ];
}

/** Pixels between a bar's edge and its label. */
const PAD = 6;

/**
 * A bar's duration as a label: inside the bar in `ink` when it fits whole, else after the bar's
 * end in the axis color, or before `before` (the bar's start by default) when the end is at the
 * plot's right edge. Never cut short, unlike a rect's own label, since half a number misleads.
 */
export function durationLabel<D>({
  text,
  from,
  to,
  top,
  height,
  ink,
  before = from,
  opacity,
}: {
  text: string;
  /** The bar's extent on the x axis, in data space. */
  from: number;
  to: number;
  /** The bar's top and height, in data space. */
  top: number;
  height: number;
  ink: ChartPaint;
  /** Where the label goes before when there's no room after, in data space. */
  before?: number | undefined;
  opacity?: number | undefined;
}): ChartCustom<D> {
  return {
    kind: "custom",
    box: { x: from, y: top, w: to - from, h: height },
    fades: false,
    opacity,
    draw(ctx, transform, theme) {
      ctx.font = chartFont(theme);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const start = transform.x(from);
      const end = transform.x(to);
      const left = Math.max(-4, start);
      const width = Math.max(2, Math.min(transform.width + 4, end) - left);
      const size = ctx.measureText(text).width;
      const middle = transform.y(top + height / 2);
      if (width > size + PAD * 2) {
        ctx.fillStyle = theme.paint(ink);
        ctx.fillText(text, left + PAD, middle);
        return;
      }
      ctx.fillStyle = theme.paint("axis");
      const after = end + PAD + size < transform.width;
      ctx.fillText(text, after ? end + PAD : transform.x(before) - PAD - size, middle);
    },
  };
}
