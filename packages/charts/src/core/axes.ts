import {
  MONTH_NAMES,
  dateText,
  hourLabel,
  wallClock,
  zoneOffsetMinutes,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";

import type { ChartInterval } from "../internal/scale.ts";
import { formatCount, formatElapsed } from "./format.ts";
import type { ChartCategorySpec } from "./internal/category.ts";
import type { TimeClock } from "./time.tsx";

export type { ChartCategory, ChartCategorySpec } from "./internal/category.ts";

/**
 * How an axis reads its data space: as time (a wall clock or time since a start), as numbers, as
 * powers of ten (the data space holds `log10` of each value, so zoom and pan stay linear), or as
 * categories, a band each, named as text rather than ticks (`ChartCategorySpec`).
 */
export type ChartAxisSpec =
  | {
      readonly type: "time";
      readonly clock?: TimeClock | undefined;
      readonly origin?: number | undefined;
    }
  | {
      readonly type: "linear";
      readonly format?: ((value: number) => string) | undefined;
      /**
       * Values to mark instead of round steps, for an axis whose values aren't evenly read (a QQ
       * plot's percentiles). Where they crowd, the earlier ones are kept: list the most important first.
       */
      readonly ticks?: ReadonlyArray<number> | undefined;
    }
  | {
      readonly type: "log";
      readonly format?: ((value: number) => string) | undefined;
      /**
       * Values to mark instead of powers of ten, for units that don't step by ten (1 s, 1 min, 1 h,
       * `BYTE_TICKS`). Where they crowd, the earlier ones are kept.
       */
      readonly ticks?: ReadonlyArray<number> | undefined;
    }
  | ChartCategorySpec;

/**
 * The sizes a log axis of bytes marks, for its `ticks`: 1, 10, and 100 of each unit in powers of
 * 1024, so each reads round through `formatBytes` (1 KB, 10 KB, 100 KB, 1 MB).
 */
export const BYTE_TICKS: ReadonlyArray<number> = [0, 1, 2, 3, 4].flatMap((unit) =>
  [1, 10, 100].map((each) => each * 1024 ** unit),
);

/**
 * The durations a log axis of milliseconds marks, for its `ticks`, most important first: powers
 * of ten up to 10 s, then 1 min, 10 min, and 1 hour, so each reads round through `formatElapsed`
 * where a power of ten past a minute would read 1m 40s.
 */
export const ELAPSED_TICKS: ReadonlyArray<number> = [
  0.01, 0.1, 1, 10, 100, 1000, 10_000, 60_000, 600_000, 3_600_000,
];

/** A tick: where it sits in data space, and its label. */
export interface ChartAxisTick {
  readonly at: number;
  readonly label: string;
}

const TIME_STEPS = [
  1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 10e3, 15e3, 30e3, 60e3, 120e3, 300e3, 600e3,
  900e3, 1800e3, 3600e3, 7200e3, 10_800e3, 21_600e3, 43_200e3, 86_400e3, 172_800e3, 604_800e3,
];
const DAY = 86_400_000;
/** A month's average length, for picking how many months a tick steps by. */
const MONTH = 30.44 * DAY;
/** Steps past a week, in calendar months: a month, a quarter, half a year, and a year. */
const MONTH_STEPS = [1, 3, 6, 12];

/**
 * Ticks at the start of every `months`th calendar month in the viewer's zone, labeled with the
 * month's short name, or the year on January.
 */
function monthTicks(interval: ChartInterval, months: number, clock: Clock): Array<ChartAxisTick> {
  const first = wallClock(interval[0], clock.timeZone);
  const ticks: Array<ChartAxisTick> = [];
  for (
    let index = Math.ceil((first.year * 12 + first.month - 1) / months) * months;
    ticks.length < 200;
    index += months
  ) {
    const year = Math.floor(index / 12);
    const month = index % 12;
    const utc = Date.UTC(year, month, 1);
    const at = utc - zoneOffsetMinutes(clock.timeZone, utc) * 60_000;
    if (at > interval[1]) {
      break;
    }
    if (at >= interval[0]) {
      ticks.push({
        at,
        label: month === 0 ? String(year) : (MONTH_NAMES[month] ?? "").slice(0, 3),
      });
    }
  }
  return ticks;
}

/** The round step that fits at most `count` ticks in `span`: 1, 2, or 5 times a power of ten. */
export function roundStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw || 1));
  const share = raw / power;
  return (share <= 1 ? 1 : share <= 2 ? 2 : share <= 5 ? 5 : 10) * power;
}

/**
 * `value` rounded up to a multiple of the round step that splits it into at most `steps`: with
 * one step, the next 1, 2, or 5 times a power of ten (14.9K reads 20K), for the top of an axis.
 * Nothing to fit gets 1.
 */
export function roundTop(value: number, steps = 1): number {
  if (value <= 0) {
    return 1;
  }
  const step = roundStep(value, steps);
  return Math.ceil(value / step - 1e-9) * step;
}

/** Multiples of `step` from `origin` inside the interval. */
function multiples(interval: ChartInterval, step: number, origin: number): Array<number> {
  const first = Math.ceil((interval[0] - origin) / step - 1e-9) * step + origin;
  const ticks: Array<number> = [];
  for (let at = first; at <= interval[1] + step * 1e-9 && ticks.length < 200; at += step) {
    ticks.push(at);
  }
  return ticks;
}

/**
 * An axis' ticks across the interval in view, spaced at least `minGap` pixels apart along
 * `length` pixels. Wall times read in the viewer's clock: hours within a day, dates beyond.
 */
export function axisTicks(
  spec: ChartAxisSpec,
  interval: ChartInterval,
  length: number,
  minGap: number,
  clock: Clock,
): Array<ChartAxisTick> {
  const count = Math.max(2, Math.floor(length / minGap));
  const span = interval[1] - interval[0];
  switch (spec.type) {
    case "time": {
      const fits = TIME_STEPS.find((candidate) => span / candidate <= count);
      // Past a tick a week, wall times step by calendar months.
      if (fits === undefined && spec.clock !== "elapsed") {
        const months =
          MONTH_STEPS.find((candidate) => span / (candidate * MONTH) <= count) ??
          Math.ceil(span / (count * 12 * MONTH)) * 12;
        return monthTicks(interval, months, clock);
      }
      const step = fits ?? DAY * 7;
      const origin = spec.clock === "elapsed" ? (spec.origin ?? 0) : 0;
      return multiples(interval, step, origin).map((at) => ({
        at,
        label:
          spec.clock === "elapsed"
            ? at === origin
              ? "0"
              : formatElapsed(at - origin)
            : step >= DAY
              ? dateText(at, clock)
              : hourLabel(at, clock),
      }));
    }
    case "linear": {
      const format = spec.format ?? ((value: number) => formatCount(value, clock.region));
      if (spec.ticks) {
        return keptTicks(spec.ticks, (value) => value, format, interval, length, minGap);
      }
      return linearTicks(interval, length, minGap).map((at) => ({ at, label: format(at) }));
    }
    case "log": {
      const format = spec.format ?? ((value: number) => formatCount(value, clock.region));
      if (spec.ticks) {
        return keptTicks(spec.ticks, logSpace, format, interval, length, minGap);
      }
      return logTicks(interval, length, minGap).map((value) => ({
        at: logSpace(value),
        label: format(value),
      }));
    }
    case "category":
      return [];
  }
}

/** The least room between ticks on a value axis whose labels sit inside the plot, in pixels. */
export const VALUE_TICK_GAP = 48;

/**
 * The round values a linear axis marks across `interval` along `length` pixels, at least `minGap`
 * apart: 1, 2, or 5 times a power of ten, so the step follows the zoom.
 */
export function linearTicks(
  interval: ChartInterval,
  length: number,
  minGap: number,
): Array<number> {
  const count = Math.max(2, Math.floor(length / minGap));
  return multiples(interval, roundStep(interval[1] - interval[0], count), 0).map((value) =>
    Number(value.toPrecision(12)),
  );
}

/**
 * The values a log axis marks across `interval` (in log space) along `length` pixels, at least
 * `minGap` apart: every power of ten, or every few when they crowd; zoomed in, 1 and 3 times each
 * power, then 1, 2, and 5 times, then every whole one; and zoomed inside a power of ten, round
 * linear steps.
 */
export function logTicks(interval: ChartInterval, length: number, minGap: number): Array<number> {
  const [low, high] = interval;
  const perPower = length / (high - low || 1);
  const mantissas =
    perPower * Math.log10(10 / 9) >= minGap
      ? [1, 2, 3, 4, 5, 6, 7, 8, 9]
      : perPower * Math.log10(2.5) >= minGap
        ? [1, 2, 5]
        : perPower * Math.log10(3) >= minGap
          ? [1, 3]
          : [1];
  const every = mantissas.length === 1 ? Math.max(1, Math.ceil(minGap / perPower)) : 1;
  const values: Array<number> = [];
  for (let power = Math.floor(low); power <= Math.ceil(high); power += 1) {
    if (power % every !== 0) {
      continue;
    }
    for (const mantissa of mantissas) {
      const at = power + Math.log10(mantissa);
      if (at >= low - 1e-9 && at <= high + 1e-9) {
        values.push(Number((mantissa * 10 ** power).toPrecision(12)));
      }
    }
  }
  if (values.length >= 2) {
    return values;
  }
  // Inside one power of ten, the finest round step whose ticks stay apart at the top, where a log
  // axis packs them tightest.
  const from = 10 ** low;
  const to = 10 ** high;
  const apart = (step: number) => perPower * Math.log10(to / Math.max(to - step, from)) >= minGap;
  let count = Math.max(1, Math.floor(length / minGap));
  while (count > 1 && !apart(roundStep(to - from, count))) {
    count -= 1;
  }
  return multiples([from, to], roundStep(to - from, count), 0).map((value) =>
    Number(value.toPrecision(12)),
  );
}

/**
 * The asked-for ticks in view, in the order given, each kept where it's at least `minGap` pixels
 * from every tick kept before it, so the first ones win when they crowd.
 */
function keptTicks(
  values: ReadonlyArray<number>,
  space: (value: number) => number,
  format: (value: number) => string,
  interval: ChartInterval,
  length: number,
  minGap: number,
): Array<ChartAxisTick> {
  return keptValues(values, space, interval, length, minGap).map((value) => ({
    at: space(value),
    label: format(value),
  }));
}

/**
 * The values, most important first, that fit inside `interval` (in the space `space` maps them
 * to) at least `minGap` pixels from every value kept before them along `length` pixels, in order
 * along the axis.
 */
export function keptValues(
  values: ReadonlyArray<number>,
  space: (value: number) => number,
  interval: ChartInterval,
  length: number,
  minGap: number,
): Array<number> {
  const span = interval[1] - interval[0] || 1;
  const kept: Array<number> = [];
  for (const value of values) {
    const at = space(value);
    if (
      at >= interval[0] &&
      at <= interval[1] &&
      kept.every((each) => (Math.abs(at - space(each)) / span) * length >= minGap)
    ) {
      kept.push(value);
    }
  }
  return kept.sort((a, b) => space(a) - space(b));
}

/** A value in a log axis' data space. */
export function logSpace(value: number): number {
  return Math.log10(Math.max(value, Number.MIN_VALUE));
}
