/**
 * The arithmetic behind `<ZoomView>`: where content sits and how big it is inside a viewport, as
 * a scale and an offset, kept in reach while it's zoomed and panned. Pure, so it's tested without
 * rendering anything.
 */

export type ZoomSize = { width: number; height: number };
export type ZoomPoint = { x: number; y: number };
/** The content's scale, and where its top left corner sits in the viewport. */
export type ZoomViewport = { scale: number; x: number; y: number };
/** The least and most a viewer zooms. */
export type ZoomLimits = { min: number; max: number };
/** Two touches: how far apart they are, and the point between them. */
export type ZoomPinch = { distance: number; center: ZoomPoint };

/** The most a viewer zooms in, and the least it zooms out, whatever fits. */
export const MAX_SCALE = 4;
export const MIN_SCALE = 0.1;

/** The scales the zoom buttons and keys step through. */
const STEPS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2, 3, 4];

/** The scale that fits the content in the box with `padding` around it, up to `max`. */
export function fitScale(content: ZoomSize, box: ZoomSize, padding: number, max = 1): number {
  if (content.width <= 0 || content.height <= 0) {
    return 1;
  }
  const scale = Math.min(
    (box.width - padding * 2) / content.width,
    (box.height - padding * 2) / content.height,
  );
  return clamp(scale, MIN_SCALE, max);
}

/** The scales a viewer allows: down to whatever fits (or `MIN_SCALE`), up to `MAX_SCALE`. */
export function scaleLimits(fit: number): ZoomLimits {
  return { min: Math.max(MIN_SCALE, Math.min(fit, 0.5)), max: MAX_SCALE };
}

/**
 * The view moved back into reach: along each axis, content smaller than the box is centered in
 * it, and larger content can't be dragged past its edges.
 */
export function clampView(
  view: ZoomViewport,
  content: ZoomSize,
  box: ZoomSize,
  padding = 0,
): ZoomViewport {
  const axis = (offset: number, length: number, room: number) => {
    const size = length * view.scale;
    if (size + padding * 2 <= room) {
      return (room - size) / 2;
    }
    return clamp(offset, room - size - padding, padding);
  };
  return {
    scale: view.scale,
    x: axis(view.x, content.width, box.width),
    y: axis(view.y, content.height, box.height),
  };
}

/** How a viewer opens: at the content's own size from its top left, or fitted to the box. */
export function initialView(
  content: ZoomSize,
  box: ZoomSize,
  mode: "natural" | "fit",
  padding: number,
  maxFit = 1,
): ZoomViewport {
  const scale = mode === "fit" ? fitScale(content, box, padding, maxFit) : 1;
  return clampView({ scale, x: padding, y: padding }, content, box, padding);
}

/** The view at `scale`, with the content under `point` (in the viewport) staying put. */
export function zoomTo(
  view: ZoomViewport,
  scale: number,
  point: ZoomPoint,
  content: ZoomSize,
  box: ZoomSize,
  limits: ZoomLimits,
  padding = 0,
): ZoomViewport {
  const next = clamp(scale, limits.min, limits.max);
  const ratio = next / view.scale;
  return clampView(
    {
      scale: next,
      x: point.x - (point.x - view.x) * ratio,
      y: point.y - (point.y - view.y) * ratio,
    },
    content,
    box,
    padding,
  );
}

/** The view moved by a drag or a scroll, kept in reach. */
export function panBy(
  view: ZoomViewport,
  dx: number,
  dy: number,
  content: ZoomSize,
  box: ZoomSize,
  padding = 0,
): ZoomViewport {
  return clampView({ ...view, x: view.x + dx, y: view.y + dy }, content, box, padding);
}

/** Whether the content at this view runs past the box along either axis, so it can be dragged. */
export function canPan(
  view: ZoomViewport,
  content: ZoomSize,
  box: ZoomSize,
  padding = 0,
): ZoomSize & { any: boolean } {
  const width = content.width * view.scale + padding * 2 > box.width + 0.5 ? 1 : 0;
  const height = content.height * view.scale + padding * 2 > box.height + 0.5 ? 1 : 0;
  return { width, height, any: width + height > 0 };
}

/** The next step up (`1`) or down (`-1`) from `scale`, within the limits. */
export function stepScale(scale: number, direction: 1 | -1, limits: ZoomLimits) {
  const next =
    direction > 0
      ? (STEPS.find((step) => step > scale + 0.001) ?? MAX_SCALE)
      : (STEPS.filter((step) => step < scale - 0.001).at(-1) ?? MIN_SCALE);
  return clamp(next, limits.min, limits.max);
}

/**
 * How much a wheel event zooms, as a factor: a notch of a mouse wheel is about 10%, and a
 * trackpad's pinch (which browsers send as a wheel with Ctrl held) follows the fingers.
 */
export function wheelFactor(deltaY: number, deltaMode: number): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.exp(-clamp(pixels, -100, 100) / 300);
}

/** A scale as a percentage, for the button that resets it. */
export function scaleLabel(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}

/** The distance between two touches and the point halfway between them, for a pinch. */
export function pinchOf(a: ZoomPoint, b: ZoomPoint): ZoomPinch {
  return {
    distance: Math.hypot(a.x - b.x, a.y - b.y),
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
  };
}

/**
 * The view during a pinch: the content under the fingers' starting midpoint follows the midpoint,
 * scaled by how far the fingers have spread.
 */
export function pinchView(
  start: ZoomViewport,
  from: ZoomPinch,
  now: ZoomPinch,
  content: ZoomSize,
  box: ZoomSize,
  limits: ZoomLimits,
  padding = 0,
): ZoomViewport {
  if (from.distance <= 0) {
    return start;
  }
  const scale = clamp((start.scale * now.distance) / from.distance, limits.min, limits.max);
  const ratio = scale / start.scale;
  return clampView(
    {
      scale,
      x: now.center.x - (from.center.x - start.x) * ratio,
      y: now.center.y - (from.center.y - start.y) * ratio,
    },
    content,
    box,
    padding,
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
