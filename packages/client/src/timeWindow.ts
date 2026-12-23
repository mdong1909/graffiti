/*
 * The math behind `TimeStrip`, `TimeTrack`, and `TimeAxis`: where a moment falls on a window of
 * time, a series' shape, and the axis's labels. Plain functions, so they're tested on their own.
 */

/** Values sampled every `step` ms from `start`, oldest first: a Prometheus range, a count per hour. */
export type TimeSeries = { start: number; step: number; values: ReadonlyArray<number> };

/** A stretch of time; without `to`, it runs to the end of the window (still going). */
export type TimeSpan = { from: number; to?: number | null };

/** Where `at` falls between `from` and `to`, from 0 to 1, clamped to the window. */
export function timeFraction(at: number, from: number, to: number): number {
  if (to <= from) {
    return 1;
  }
  return Math.min(1, Math.max(0, (at - from) / (to - from)));
}

/**
 * The highest value in a series, inside `window` when given, at least 1 so an empty or all-zero
 * one draws flat.
 */
export function seriesPeak(series: TimeSeries, window?: { from: number; to: number }): number {
  const values = window
    ? series.values.filter((_, index) => {
        const at = series.start + index * series.step;
        return at >= window.from && at <= window.to;
      })
    : series.values;
  return Math.max(1, ...values);
}

/** A span's left edge and width as fractions of the window, or null when it falls outside. */
export function spanExtent(
  span: TimeSpan,
  window: { from: number; to: number },
): { left: number; width: number } | null {
  const end = span.to ?? window.to;
  if (end < window.from || span.from > window.to || end < span.from) {
    return null;
  }
  const left = timeFraction(span.from, window.from, window.to);
  return { left, width: timeFraction(end, window.from, window.to) - left };
}

/**
 * How long before `to` a tick is, as an axis label: "Now" at the end, then "15m ago", "6h ago",
 * "3d ago", whichever unit gives a whole number first.
 */
export function relativeTick(at: number, to: number): string {
  const minutes = Math.round((to - at) / 60_000);
  if (minutes <= 0) {
    return "Now";
  }
  if (minutes < 60 || minutes % 60 !== 0) {
    return `${minutes}m ago`;
  }
  const hours = minutes / 60;
  return hours < 48 || hours % 24 !== 0 ? `${hours}h ago` : `${hours / 24}d ago`;
}

/** `count` evenly spaced moments from `from` to `to`, both ends included. */
export function axisTicks(from: number, to: number, count: number): Array<number> {
  if (count < 2) {
    return [to];
  }
  return Array.from({ length: count }, (_, index) => from + ((to - from) * index) / (count - 1));
}

/**
 * Where a series sampled from `start` every `step` sits across a window of time, as positions
 * of its samples from the window's start to its end: a `Sparkline`'s `domain`, so its line lines
 * up with a `TimeAxis` over the same window.
 */
export function windowDomain(
  series: { start: number; step: number },
  window: { from: number; to: number },
): readonly [number, number] {
  return [(window.from - series.start) / series.step, (window.to - series.start) / series.step];
}
