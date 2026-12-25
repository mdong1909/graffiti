import type { ChartInterval } from "../../internal/scale.ts";

/**
 * What part of the data a chart shows: an interval on each axis, in data space. Zooming and
 * panning change only this, never the marks, so a chart of 20,000 marks zooms without laying
 * itself out again.
 */
export interface ChartView {
  readonly x: ChartInterval;
  readonly y: ChartInterval;
}

/**
 * Data space to pixels and back, for one view at one size: a scale and an offset per axis. On a
 * value axis `y` grows upward, so its scale is negative; on rows it grows down.
 */
export interface ChartTransform {
  readonly width: number;
  readonly height: number;
  /** Pixels per unit of data on each axis (negative on an upward y). */
  readonly kx: number;
  readonly ky: number;
  x(value: number): number;
  y(value: number): number;
  invertX(px: number): number;
  invertY(px: number): number;
}

/** The transform showing `view` in a plot `width` by `height`; `upward` puts larger y at the top. */
export function chartTransform(
  view: ChartView,
  width: number,
  height: number,
  upward: boolean,
): ChartTransform {
  const [x0, x1] = view.x;
  const [y0, y1] = view.y;
  const kx = width / (x1 - x0 || 1);
  const ky = (upward ? -height : height) / (y1 - y0 || 1);
  const oy = upward ? height : 0;
  return {
    width,
    height,
    kx,
    ky,
    x: (value) => (value - x0) * kx,
    y: (value) => (value - y0) * ky + oy,
    invertX: (px) => px / kx + x0,
    invertY: (px) => (px - oy) / ky + y0,
  };
}

/** An interval scaled by `factor` (under 1 zooms in) around `at`. */
export function zoomInterval(interval: ChartInterval, at: number, factor: number): ChartInterval {
  return [at - (at - interval[0]) * factor, at + (interval[1] - at) * factor];
}

/**
 * Keeps an interval inside `full` and no narrower than `full` divided by `maxZoom`, keeping its
 * span when it runs off an end, so panning stops at the edge.
 */
export function clampInterval(
  interval: ChartInterval,
  full: ChartInterval,
  maxZoom: number,
): ChartInterval {
  const fullSpan = full[1] - full[0];
  const span = Math.min(fullSpan, Math.max(fullSpan / maxZoom, interval[1] - interval[0]));
  const from = Math.min(full[1] - span, Math.max(full[0], interval[0]));
  return [from, from + span];
}

/** An interval moved by `shift` data units. */
export function panInterval(interval: ChartInterval, shift: number): ChartInterval {
  return [interval[0] + shift, interval[1] + shift];
}

/** Whether `inner` shows less than `full`, so the chart offers to zoom back out. */
export function isZoomed(inner: ChartInterval, full: ChartInterval): boolean {
  const span = full[1] - full[0];
  return inner[1] - inner[0] < span * 0.999;
}

/** `range` with a share of its span added on each side, for zooming to a mark with room around it. */
export function padInterval(range: ChartInterval, share = 0.08): ChartInterval {
  const pad = Math.max((range[1] - range[0]) * share, Number.EPSILON);
  return [range[0] - pad, range[1] + pad];
}
