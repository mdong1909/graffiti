import { roundStep } from "../../core/axes.ts";
import type { ChartBox } from "../../core/scene.ts";
import type { ChartInterval } from "../../internal/scale.ts";

/** Whether a point in data space is inside a box. */
export function scatterInRegion(region: ChartBox, x: number, y: number): boolean {
  return x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h;
}

/** Round numbers around some values, for a linear axis: [0, 50] for 3 to 47. */
export function scatterValueDomain(values: ReadonlyArray<number>): ChartInterval {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (Number.isFinite(value)) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  if (!Number.isFinite(low)) {
    return [0, 1];
  }
  if (low === high) {
    return [low - 1, high + 1];
  }
  const step = roundStep(high - low, 5);
  return [Math.floor(low / step) * step, Math.ceil(high / step) * step];
}
