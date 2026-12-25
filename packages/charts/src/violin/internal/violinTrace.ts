import type { ChartTransform } from "../../core/internal/transform.ts";
import type { GroupPlacement } from "../../distribution/distribution.ts";
import { densityAt } from "../../distribution/stats.ts";
import type { ViolinShape } from "../violin.ts";

/**
 * Traces a violin as a closed path in pixels around group center `g`: `sides` 0 for both halves,
 * -1 for the half before the center (left of a column, above a row), 1 for the half after it.
 * `half` is the widest a half reaches in pixels, at density `peak`.
 */
export function traceViolin(
  ctx: CanvasRenderingContext2D,
  t: ChartTransform,
  place: GroupPlacement,
  g: number,
  shape: ViolinShape,
  half: number,
  peak: number,
  sides: -1 | 0 | 1,
): void {
  const width = (index: number) => (half * (shape.density[index] ?? 0)) / (peak || 1);
  const point = (index: number, offset: number): readonly [number, number] => {
    const [px, py] = place.at(t, g, shape.at[index] ?? 0);
    return place.horizontal ? [px, py + offset] : [px + offset, py];
  };
  const out = sides === -1 ? -1 : 1;
  const back = sides === 0 ? -1 : sides === -1 ? 1 : -1;
  const count = shape.at.length;
  for (let index = 0; index < count; index += 1) {
    const [x, y] = point(index, out * width(index));
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  for (let index = count - 1; index >= 0; index -= 1) {
    const [x, y] = point(index, sides === 0 ? back * width(index) : 0);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Whether a pixel point is inside a violin traced as `traceViolin` does. */
export function insideViolin(
  t: ChartTransform,
  place: GroupPlacement,
  g: number,
  shape: ViolinShape,
  half: number,
  peak: number,
  sides: -1 | 0 | 1,
  px: number,
  py: number,
): boolean {
  const [offset, v] = place.offset(t, g, px, py);
  if ((sides === -1 && offset > 0) || (sides === 1 && offset < 0)) {
    return false;
  }
  return Math.abs(offset) <= Math.max(3, (half * densityAt(shape, v)) / (peak || 1));
}
