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

export const clampPercentageBox = <T extends PercentageBox>(box: T): T => ({
  ...box,
  positionX: clampPercentage(box.positionX),
  positionY: clampPercentage(box.positionY),
  width: clampPercentage(box.width),
  height: clampPercentage(box.height),
});
