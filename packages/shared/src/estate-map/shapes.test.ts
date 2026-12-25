import { describe, expect, it } from "vite-plus/test";

import { getBounds, getInsidePoint, isInside } from "./shapes.ts";
import type { Shape } from "./shapes.ts";

const SQUARE: Shape = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

describe("getInsidePoint", () => {
  it("stays inside a thin corner whose middle is outside it", () => {
    const corner: Shape = [
      [0, 0],
      [100, 0],
      [100, 10],
      [10, 10],
      [10, 100],
      [0, 100],
    ];

    expect(isInside(getInsidePoint(corner), corner)).toBe(true);
  });

  it("takes the middle where that is inside", () => {
    expect(getInsidePoint(SQUARE)).toEqual([5, 5]);
  });
});

describe("isInside", () => {
  const CORNER: Shape = [
    [0, 0],
    [10, 0],
    [10, 5],
    [5, 5],
    [5, 10],
    [0, 10],
  ];

  it("leaves out the corner that is cut out of a shape", () => {
    expect(isInside([2, 8], CORNER)).toBe(true);
    expect(isInside([8, 8], CORNER)).toBe(false);
  });
});

describe("getBounds", () => {
  it("measures as many points as the largest map file can have", () => {
    const points = Array.from({ length: 300_000 }, (_, index): Shape[number] => [
      index % 1000,
      (index % 700) - 100,
    ]);

    expect(getBounds(points)).toEqual({ left: 0, top: -100, width: 999, height: 699 });
  });
});
