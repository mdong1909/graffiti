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
  it("recoils from the finger position, rebounds and pauses before springing home", () => {
    expect(releasePull(1, 0)?.depth).toBe(1);
    expect(releasePull(1, 100)?.depth).toBeLessThan(0.9);
    expect(releasePull(1, 190)?.depth).toBeGreaterThan(0.9);
    const rest = releasePull(1, 500);
    expect(rest?.pause).toBeGreaterThan(0);
    expect(releasePull(1, 500 + (rest?.pause ?? 0))?.depth).toBeCloseTo(0.9);
    expect(releasePull(1, 1100)?.depth).toBeLessThan(0);
    expect(releasePull(1, 1100)?.depth).toBeGreaterThan(-0.04);
    expect(releasePull(1, 1600)).toBeUndefined();
  });

  it("returns a short pull promptly instead of holding it open", () => {
    expect(releasePull(0.2, 100)?.depth).toBeLessThan(0.1);
    expect(releasePull(0.2, 600)).toBeUndefined();
  });
});
