import type { ChartInterval } from "../../internal/scale.ts";
import type { ChartTheme } from "./theme.ts";
import type { ChartTransform } from "./transform.ts";

/**
 * A matrix's crosshair, for a chart's `overlay`: everything outside the hovered cell's row and
 * column fades back, so both can be read out to their names.
 */
export function drawMatrixCrosshair(
  ctx: CanvasRenderingContext2D,
  transform: ChartTransform,
  theme: ChartTheme,
  cell: {
    /** The hovered cell's column and row in data space. */
    readonly x: ChartInterval;
    readonly y: ChartInterval;
    /** Where the last row ends in data space. */
    readonly end: number;
  },
): void {
  const left = transform.x(cell.x[0]);
  const right = transform.x(cell.x[1]);
  ctx.fillStyle = theme.paint("panel");
  ctx.globalAlpha = 0.55;
  for (const [from, to] of [
    [transform.y(0), transform.y(cell.y[0])],
    [transform.y(cell.y[1]), transform.y(cell.end)],
  ] as const) {
    ctx.fillRect(0, from, left, to - from);
    ctx.fillRect(right, from, transform.width - right, to - from);
  }
  ctx.globalAlpha = 1;
}
