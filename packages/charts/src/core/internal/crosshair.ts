import type { ChartInterval } from "../../internal/scale.ts";
import type { ChartBox, ChartIndexedMark } from "../scene.ts";

/**
 * A place along x where a chart reads every series at once: a moment on a time chart, a value on
 * a distribution's axis. It's a part someone can point at, with an id of its own.
 */
export interface ChartCrosshairStep<D> {
  /** Its place along x in data space. */
  readonly at: number;
  /** Its id, apart from every other mark's in the chart. */
  readonly id: string;
  /** What the chart reads here: what its tooltip, `describe`, selection, and `link` get. */
  readonly datum: D;
}

/** The steps a chart reads every series at, and the stretch of y they span. */
export interface ChartCrosshair<D> {
  /** The steps, in order along x. */
  readonly steps: ReadonlyArray<ChartCrosshairStep<D>>;
  /** The stretch of y it spans in data space, which hover and focus draw its line across. */
  readonly y: ChartInterval;
  /** The step the keys start on; the first by default. */
  readonly first?: number | undefined;
}

/**
 * The mark for a crosshair: pointing anywhere over the plot reads the nearest step, which hover and
 * focus draw as a line across `y`, and where the shared cursor sits meanwhile, so every chart in a
 * sync draws its line where the values are read; left and right move a step at a time. Anything laid out
 * over it (a line, a marker) is still pointed at where the pointer is on it.
 */
export function crosshairMark<D>(crosshair: ChartCrosshair<D>): ChartIndexedMark<D> {
  const { steps, y } = crosshair;
  const count = steps.length;
  let indexes: Map<string, number> | null = null;
  const indexOf = (part: string): number => {
    indexes ??= new Map(steps.map((step, index) => [step.id, index]));
    return indexes.get(part) ?? -1;
  };
  const place = (index: number) => steps[index]?.at ?? 0;
  const id = (index: number) => steps[index]?.id ?? "";
  // Where step `index` meets the next: halfway, or half a step past the last.
  const edge = (index: number) => {
    if (index < 0) {
      return place(0) - (place(1) - place(0)) / 2;
    }
    if (index >= count - 1) {
      return place(count - 1) + (place(count - 1) - place(count - 2)) / 2;
    }
    return (place(index) + place(index + 1)) / 2;
  };
  // The first step at or past `x`, found by halving.
  const firstFrom = (x: number) => {
    let low = 0;
    let high = count;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (place(middle) < x) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return low;
  };
  const nearest = (x: number) => {
    const after = firstFrom(x);
    if (after <= 0) {
      return 0;
    }
    if (after >= count) {
      return count - 1;
    }
    return x - place(after - 1) <= place(after) - x ? after - 1 : after;
  };
  const boxOf = (index: number): ChartBox => {
    const from = count === 1 ? place(0) : edge(index - 1);
    const to = count === 1 ? place(0) : edge(index);
    return { x: from, w: to - from, y: Math.min(y[0], y[1]), h: Math.abs(y[1] - y[0]) };
  };
  return {
    kind: "indexed",
    layer: "back",
    box: {
      x: count === 0 ? 0 : boxOf(0).x,
      w: count === 0 ? 0 : boxOf(count - 1).x + boxOf(count - 1).w - boxOf(0).x,
      y: Math.min(y[0], y[1]),
      h: Math.abs(y[1] - y[0]),
    },
    partAt: (px, _py, t) => {
      if (count === 0) {
        return null;
      }
      const x = t.invertX(px);
      const index = nearest(x);
      const box = boxOf(index);
      return count === 1 || (x >= box.x && x <= box.x + box.w) ? id(index) : null;
    },
    datumOf: (part) => steps[indexOf(part)]?.datum,
    boxOf: (part) => {
      const index = indexOf(part);
      return index === -1 ? null : boxOf(index);
    },
    first: () => (count === 0 ? null : id(Math.min(count - 1, Math.max(0, crosshair.first ?? 0)))),
    next: (part, direction) => {
      const index = indexOf(part);
      if (index === -1 || direction === "up" || direction === "down") {
        return null;
      }
      const next = index + (direction === "right" ? 1 : -1);
      return next >= 0 && next < count ? id(next) : null;
    },
    toward: (x, _y, direction) => {
      if (count === 0) {
        return null;
      }
      const index =
        direction === "right"
          ? firstFrom(x + Number.EPSILON * Math.max(1, Math.abs(x)))
          : direction === "left"
            ? firstFrom(x) - 1
            : nearest(x);
      return index >= 0 && index < count ? id(index) : null;
    },
    place: (part) => place(indexOf(part)),
    each: (visit) => {
      for (const step of steps) {
        visit(step.id, step.datum);
      }
    },
    outline: (ctx, part, t) => {
      const index = indexOf(part);
      if (index === -1) {
        return;
      }
      const x = Math.round(t.x(place(index))) + 0.5;
      ctx.moveTo(x, t.y(y[0]));
      ctx.lineTo(x, t.y(y[1]));
    },
  };
}
