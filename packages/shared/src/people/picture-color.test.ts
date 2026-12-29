import { describe, expect, it } from "vite-plus/test";

import { findPictureColor, NEUTRAL_PICTURE_COLOR } from "./picture-color.ts";

const WHITE = [255, 255, 255, 255];
const BLACK = [0, 0, 0, 255];
const GREEN = [120, 190, 40, 255];
const ORANGE = [240, 90, 34, 255];

const draw = (...parts: ReadonlyArray<[pixel: ReadonlyArray<number>, count: number]>) =>
  parts.flatMap(([pixel, count]) => Array.from({ length: count }, () => pixel).flat());

describe("findPictureColor", () => {
  it("finds a logo's color among the white and black around it", () => {
    expect(findPictureColor(draw([WHITE, 800], [BLACK, 150], [GREEN, 50]))).toBe("#78be28");
  });

  it("takes the color there is most of, not a mix", () => {
    expect(findPictureColor(draw([ORANGE, 70], [GREEN, 30]))).toBe("#f05a22");
  });

  it("keeps the reds on both sides of 0° together", () => {
    const color = findPictureColor(
      draw([[220, 20, 25, 255], 30], [[220, 25, 20, 255], 30], [GREEN, 50]),
    );

    expect(color).toBe("#dc1717");
  });

  it("is neutral for a picture without color", () => {
    expect(findPictureColor(draw([WHITE, 50], [BLACK, 50]))).toBe(NEUTRAL_PICTURE_COLOR);
    expect(findPictureColor(draw([WHITE, 999], [ORANGE, 1]))).toBe(NEUTRAL_PICTURE_COLOR);
    expect(findPictureColor([])).toBe(NEUTRAL_PICTURE_COLOR);
  });

  it("leaves out what can't be seen", () => {
    expect(findPictureColor(draw([[240, 90, 34, 0], 90], [GREEN, 10]))).toBe("#78be28");
  });
});
