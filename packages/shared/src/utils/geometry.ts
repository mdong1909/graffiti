import { clamp } from "remeda";

export type Size = {
  width: number;
  height: number;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PercentageBox = {
  positionX: number;
  positionY: number;
  width: number;
  height: number;
};

const clampPercentage = (value: number) => clamp(value, { min: 0, max: 100 });

const toPixels = (percentage: number, total: number) => (percentage / 100) * total;

const toPercentage = (pixels: number, total: number) => (pixels / total) * 100;

export const toPixelRect = (box: PercentageBox, page: Size): Rect => ({
  x: toPixels(box.positionX, page.width),
  y: toPixels(box.positionY, page.height),
  width: toPixels(box.width, page.width),
  height: toPixels(box.height, page.height),
});

export const toPercentageBox = (rect: Rect, page: Size): PercentageBox => ({
  positionX: toPercentage(rect.x, page.width),
  positionY: toPercentage(rect.y, page.height),
  width: toPercentage(rect.width, page.width),
  height: toPercentage(rect.height, page.height),
});

// Far more than the rounding (about 1e-14), and far less than a pixel of any page.
const ROUNDING_TOLERANCE = 1e-6;

/**
 * Puts back the values of `previous` that `next` differs from only by rounding, since a percentage turned into
 * pixels and back is rarely the exact number it was.
 */
export const ignoreRounding = (previous: PercentageBox, next: PercentageBox): PercentageBox => {
  const keep = (key: keyof PercentageBox) =>
    Math.abs(next[key] - previous[key]) < ROUNDING_TOLERANCE ? previous[key] : next[key];

  return {
    positionX: keep("positionX"),
    positionY: keep("positionY"),
    width: keep("width"),
    height: keep("height"),
  };
};

export const clampPercentageBox = <T extends PercentageBox>(box: T): T => ({
  ...box,
  positionX: clampPercentage(box.positionX),
  positionY: clampPercentage(box.positionY),
  width: clampPercentage(box.width),
  height: clampPercentage(box.height),
});
