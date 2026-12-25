import type { ChartPaint } from "../paint.ts";
import type { ChartTheme } from "./theme.ts";

/** The dot's radius in pixels. */
const DOT = 3;

/** A dot on each line where the cursor crosses it, for a chart's `overlay`; places are in pixels. */
export function drawCursorDots(
  ctx: CanvasRenderingContext2D,
  theme: ChartTheme,
  dots: Iterable<{ readonly x: number; readonly y: number; readonly paint: ChartPaint }>,
): void {
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.paint("panel");
  for (const { x, y, paint } of dots) {
    ctx.beginPath();
    ctx.arc(x, y, DOT, 0, Math.PI * 2);
    ctx.fillStyle = theme.paint(paint);
    ctx.fill();
    ctx.stroke();
  }
}
