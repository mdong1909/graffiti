import { chartFont } from "../core/internal/draw.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartCustom } from "../core/scene.ts";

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
