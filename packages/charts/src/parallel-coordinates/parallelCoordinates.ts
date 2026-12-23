import { VALUE_TICK_GAP, keptValues, linearTicks, logTicks } from "../core/axes.ts";
/** One axis of a parameter sweep: a parameter that was set, or a result that was measured. */
export interface SweepAxis {
  readonly id: string;
  readonly label: string;
  readonly kind: "parameter" | "result";
  /** Named values for an axis that takes a few (an allocator); a run's value is the name's index. */
  readonly categories?: ReadonlyArray<string> | undefined;
  /** Powers of ten apart, for values across orders of magnitude (batch sizes, latencies). */
  readonly log?: boolean | undefined;
  /**
   * The values to mark, most important first, where the round values the core picks don't suit:
   * `BYTE_TICKS` for sizes in bytes. Ticks too close to one kept before them are left out.
   */
  readonly ticks?: ReadonlyArray<number> | undefined;
  /** A value as it reads: `formatElapsed` for a latency. */
  readonly format?: ((value: number) => string) | undefined;
  /** Which end of a result is better, so coloring by it makes the best runs strongest. */
  readonly better?: "lower" | "higher" | undefined;
}

/** One run of the sweep: a value for every axis, by the axis' id. */
export interface SweepRun {
  readonly id: string;
  readonly values: Readonly<Record<string, number>>;
}

/** A range kept on an axis, from 0 (its bottom) to 1 (its top). */
export interface SweepBrush {
  readonly from: number;
  readonly to: number;
}

/** How an axis places its values: from a value to 0 at its bottom and 1 at its top, and back. */
export interface SweepScale {
  readonly min: number;
  readonly max: number;
  toUnit(value: number): number;
  fromUnit(unit: number): number;
}

/** An axis' scale over the runs' values: its categories spread evenly, or the runs' extent. */
export function sweepScale(axis: SweepAxis, runs: ReadonlyArray<SweepRun>): SweepScale {
  if (axis.categories) {
    const last = Math.max(1, axis.categories.length - 1);
    const single = axis.categories.length <= 1;
    return {
      min: 0,
      max: last,
      toUnit: (value) => (single ? 0.5 : value / last),
      fromUnit: (unit) => unit * last,
    };
  }
  let min = Infinity;
  let max = -Infinity;
  for (const run of runs) {
    const value = run.values[axis.id];
    if (value !== undefined && Number.isFinite(value) && (!axis.log || value > 0)) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  if (!Number.isFinite(min)) {
    min = axis.log ? 1 : 0;
    max = axis.log ? 10 : 1;
  }
  const space = (value: number) =>
    axis.log ? Math.log10(Math.max(value, Number.MIN_VALUE)) : value;
  const from = space(min);
  const span = space(max) - from;
  return {
    min,
    max,
    toUnit: (value) => (span === 0 ? 0.5 : (space(value) - from) / span),
    fromUnit: (unit) => {
      const at = from + unit * span;
      return axis.log ? 10 ** at : at;
    },
  };
}

/**
 * Every run's place on each axis, from 0 to 1, as one column per axis in the axes' order, so a
 * redraw or a filter reads numbers in a row without looking anything up. A missing value is NaN.
 */
export function sweepColumns(
  axes: ReadonlyArray<SweepAxis>,
  runs: ReadonlyArray<SweepRun>,
  scales: ReadonlyArray<SweepScale>,
): Array<Float32Array> {
  return axes.map((axis, a) => {
    const column = new Float32Array(runs.length);
    const scale = scales[a];
    runs.forEach((run, r) => {
      const value = run.values[axis.id];
      column[r] = value === undefined || !scale ? Number.NaN : scale.toUnit(value);
    });
    return column;
  });
}

/**
 * Which runs every brush keeps: 1 for a run inside each brushed axis' range, 0 for the rest. Axes
 * without a brush keep everything. A run missing a brushed axis' value isn't kept.
 */
export function keptRuns(
  columns: ReadonlyArray<Float32Array>,
  axes: ReadonlyArray<SweepAxis>,
  brushes: ReadonlyMap<string, SweepBrush>,
  count: number,
): Uint8Array {
  const kept = new Uint8Array(count).fill(1);
  axes.forEach((axis, a) => {
    const brush = brushes.get(axis.id);
    const column = columns[a];
    if (!brush || !column) {
      return;
    }
    const low = Math.min(brush.from, brush.to);
    const high = Math.max(brush.from, brush.to);
    for (let r = 0; r < count; r += 1) {
      const unit = column[r] ?? Number.NaN;
      // A category sits exactly on its tick, so a brush reaching it keeps it despite rounding.
      if (!(unit >= low - 1e-6 && unit <= high + 1e-6)) {
        kept[r] = 0;
      }
    }
  });
  return kept;
}

/** Where an axis moves from its menu. */
export type SweepAxisMove = "left" | "right" | "start" | "end";

/** The axes' order with one axis moved; the same order when it can't go that way. */
export function moveSweepAxis(
  order: ReadonlyArray<string>,
  id: string,
  move: SweepAxisMove,
): Array<string> {
  const from = order.indexOf(id);
  if (from === -1) {
    return [...order];
  }
  const to =
    move === "start"
      ? 0
      : move === "end"
        ? order.length - 1
        : Math.max(0, Math.min(order.length - 1, from + (move === "left" ? -1 : 1)));
  const next = order.filter((each) => each !== id);
  next.splice(to, 0, id);
  return next;
}

/** A tick on an axis: where it sits from 0 to 1, and its value. */
export interface SweepTick {
  readonly unit: number;
  readonly value: number;
}

/** The fewest pixels between an end's label and the nearest tick's, so the two never run together. */
const END_GAP = 18;

/**
 * An axis' ticks along `length` pixels: every category, or the axis' own `ticks` or the round
 * values the core marks on a value axis (powers of ten, then 3 times or 2 and 5 times each, on a log one),
 * with both ends of a numeric axis labeled first, so the top and bottom always say how far it
 * goes and a tick too close to either is left out.
 */
export function sweepTicks(axis: SweepAxis, scale: SweepScale, length: number): Array<SweepTick> {
  if (axis.categories) {
    return axis.categories.map((_, index) => ({ unit: scale.toUnit(index), value: index }));
  }
  if (scale.min === scale.max) {
    return [{ unit: 0.5, value: scale.min }];
  }
  const unit = (value: number) => scale.toUnit(value);
  const values = axis.ticks
    ? keptValues(axis.ticks, unit, [0, 1], length, VALUE_TICK_GAP)
    : axis.log
      ? logTicks([Math.log10(scale.min), Math.log10(scale.max)], length, VALUE_TICK_GAP)
      : linearTicks([scale.min, scale.max], length, VALUE_TICK_GAP);
  return keptValues([scale.min, scale.max, ...values], unit, [0, 1], length, END_GAP).map(
    (value) => ({ unit: unit(value), value }),
  );
}

/**
 * How strongly a run is colored by a result, from 0 to 1, with the best end strongest: the low
 * end for a result where lower is better.
 */
export function colorAmount(axis: SweepAxis, unit: number): number {
  return axis.better === "lower" ? 1 - unit : unit;
}

/** The axis a brush drawn across `from` to `to` (in axis positions) is on: the nearest to its middle inside it, else the nearest to it within half a step. */
export function brushedAxis(from: number, to: number, count: number): number | null {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const middle = (low + high) / 2;
  let best: number | null = null;
  for (let index = 0; index < count; index += 1) {
    const reach = index < low ? low - index : index > high ? index - high : 0;
    if (reach <= 0.5 && (best === null || Math.abs(index - middle) < Math.abs(best - middle))) {
      best = index;
    }
  }
  return best;
}
