import { describe, expect, it } from "vite-plus/test";

import { pullDepth, releasePull } from "./estatePull.ts";

describe("pullDepth", () => {
  it("keeps stretching with diminishing travel past a full pull", () => {
    const start = pullDepth(100) - pullDepth(0);
    const middle = pullDepth(260) - pullDepth(160);
    const end = pullDepth(360) - pullDepth(260);
    expect(start).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(end);
    expect(end).toBeGreaterThan(0);
    expect(pullDepth(360)).toBeLessThan(1);
    expect(pullDepth(380)).toBeGreaterThan(1);
    expect(pullDepth(1000)).toBeLessThanOrEqual(1.1);
  });
});

describe("releasePull", () => {
  it("snaps back immediately from full bloom with one small rebound", () => {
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
