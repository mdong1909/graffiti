/** Room around a sparkline's line, so the dot at either end isn't cut off. */
export const SPARK_INSET = 4;

/**
 * The positions a line's width stands for, first to last. Its points sit at 0 up to their count
 * less one, so a span reaching further left leaves room before them.
 */
export type SparkDomain = readonly [first: number, last: number];

/** How far across the line (0 to 1) position `at` sits. */
function acrossAt(at: number, [first, last]: SparkDomain): number {
  return last === first ? 0 : (at - first) / (last - first);
}

/** The point nearest a pointer at `fraction` of the way across the line (0 to 1). */
export function nearestPoint(fraction: number, [first, last]: SparkDomain, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(first + fraction * (last - first))));
}

/**
 * The point a key moves to from `active` (the last point when none is active yet), or null for
 * a key the sparkline doesn't use.
 */
export function stepPoint(key: string, active: number | null, last: number): number | null {
  const from = active ?? last;
  switch (key) {
    case "ArrowLeft":
      return Math.max(0, from - 1);
    case "ArrowRight":
      return Math.min(last, from + 1);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}

/** Where a label hangs from inside a box: a CSS length across and pixels down. */
export type SparklineAnchor = { left: string; top: number };

/**
 * Where the label hangs from, as CSS lengths inside the sparkline's box: above the active point,
 * with the line drawn from zero up to `max`.
 */
export function anchorAt(
  active: number,
  value: number,
  domain: SparkDomain,
  max: number,
  height: number,
): SparklineAnchor {
  const across = acrossAt(active, domain);
  return {
    left: `calc(${SPARK_INSET}px + (100% - ${2 * SPARK_INSET}px) * ${across})`,
    top: SPARK_INSET + (1 - value / Math.max(1, max)) * (height - 2 * SPARK_INSET),
  };
}

/**
 * Which way the label opens: toward the middle of the line, so it stays over the sparkline and
 * never covers what sits beside it (a row's name on the left, its count on the right).
 */
export function labelSide(active: number, domain: SparkDomain): "top-start" | "top-end" {
  return acrossAt(active, domain) > 0.5 ? "top-end" : "top-start";
}
