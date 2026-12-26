import { describe, expect, it } from "vite-plus/test";

import { pullDepth, releasePull } from "./estatePull.ts";

describe("pullDepth", () => {
  it("requires a deep pull and adds resistance as the tree reaches full bloom", () => {
    const depth = (distance: number) => pullDepth(distance, 740);
    expect(depth(240)).toBeCloseTo(0.5);
    expect(depth(580)).toBeLessThan(1);
    expect(depth(590)).toBeGreaterThan(1);
    expect(depth(590) - depth(490)).toBeLessThan(depth(490) - depth(390));
    expect(depth(690)).toBeGreaterThan(depth(590));
    expect(depth(1000)).toBeLessThanOrEqual(1.1);
  });

  it("keeps full bloom within reach on shorter screens without magnifying tiny swipes", () => {
    expect(pullDepth(200, 400)).toBeCloseTo(pullDepth(200, 740));
    expect(pullDepth(300, 400)).toBeLessThan(1);
    expect(pullDepth(350, 400)).toBeGreaterThan(1);
    expect(pullDepth(50, 60)).toBeLessThan(0.25);
  });
});

describe("releasePull", () => {
  it("snaps back with one small rebound once the hold ends", () => {
    expect(releasePull(1, 0)).toBe(1);
    expect(releasePull(1, 50)).toBeLessThan(0.5);
    expect(releasePull(1, 100)).toBeLessThan(0.05);
    expect(releasePull(1, 145)).toBeLessThan(0);
    expect(releasePull(1, 145)).toBeGreaterThan(-0.04);
    expect(releasePull(1, 250)).toBeCloseTo(0, 2);
    expect(releasePull(1, 320)).toBeUndefined();
  });

  it("settles a short pull sooner than a long stretch", () => {
    expect(releasePull(0.2, 250)).toBeUndefined();
    expect(releasePull(1.1, 250)).toBeDefined();
    expect(releasePull(1.1, 320)).toBeUndefined();
  });
});
