import { clamp } from "remeda";

// In absolute stage coordinates.
export type TransformerBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};

type Page = { width: number; height: number };

/**
 * Each edge is clamped on its own: an anchor dragged past the page stops that edge there while the
 * others still follow the mouse.
 */
export const boundTransformerBoxToPage = (box: TransformerBox, page: Page): TransformerBox => {
  if (box.width <= 0 || box.height <= 0) {
    return box;
  }

  const left = clamp(box.x, { min: 0, max: page.width });
  const top = clamp(box.y, { min: 0, max: page.height });
  const right = clamp(box.x + box.width, { min: 0, max: page.width });
  const bottom = clamp(box.y + box.height, { min: 0, max: page.height });

  return {
    ...box,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
};
