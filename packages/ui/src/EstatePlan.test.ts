import { describe, expect, it } from "vite-plus/test";

import { plantTree } from "./EstatePlan.tsx";
import type { PlanTree } from "./EstatePlan.tsx";

/** Every tree there's room for at a width, planted one at a time. */
const plantAll = (width: number) => {
  let planted: ReadonlyArray<PlanTree> = [];
  let next = plantTree(planted, width);

  while (next.length > planted.length) {
    planted = next;
    next = plantTree(planted, width);
  }

  return { planted, afterFull: next };
};

describe("plantTree", () => {
  it("adds one tree at a time, each in its own spot, then clears them when there's no room", () => {
    const { planted, afterFull } = plantAll(1400);

    expect(planted).toHaveLength(24);
    expect(new Set(planted.map(({ x, y }) => `${x} ${y}`)).size).toBe(24);
    expect(afterFull).toEqual([]);
  });

  it.each([375, 560, 768, 1000])("plants only where a page %ipx wide shows", (width) => {
    const { planted } = plantAll(width);

    expect(planted.length).toBeGreaterThan(4);
    expect(planted.every(({ x, radius }) => Math.abs(x) + radius <= width / 2)).toBe(true);
  });

  it("keeps clear of the middle below the wordmark, where the plan fades out", () => {
    const { planted } = plantAll(1400);

    expect(planted.filter(({ x, y }) => Math.abs(x) < 480 && y > 105)).toEqual([]);
  });

  it("clears trees that a narrower page no longer has room to add to", () => {
    expect(plantTree(plantAll(1400).planted, 375)).toEqual([]);
  });
});
