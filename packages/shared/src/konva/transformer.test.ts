import { describe, expect, it } from "vite-plus/test";

import { boundTransformerBoxToPage } from "./transformer.ts";

const PAGE = { width: 800, height: 1000 };

const box = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  width,
  height,
  rotation: 0,
});

describe("boundTransformerBoxToPage", () => {
  it("leaves a box on the page as it is", () => {
    expect(boundTransformerBoxToPage(box(50, 100, 200, 150), PAGE)).toEqual(box(50, 100, 200, 150));
  });

  it("pins the right edge to the page while a right anchor is dragged past it", () => {
    expect(boundTransformerBoxToPage(box(500, 100, 400, 150), PAGE)).toEqual(
      box(500, 100, 300, 150),
    );
  });

  it("pins the left edge to the page, keeping the right edge where it was", () => {
    expect(boundTransformerBoxToPage(box(-50, 100, 300, 150), PAGE)).toEqual(box(0, 100, 250, 150));
  });

  it("pins the axes independently, so the other axis still follows the mouse", () => {
    expect(boundTransformerBoxToPage(box(600, 100, 300, 400), PAGE)).toEqual(
      box(600, 100, 200, 400),
    );
    expect(boundTransformerBoxToPage(box(600, 900, 100, 400), PAGE)).toEqual(
      box(600, 900, 100, 100),
    );
  });
});
