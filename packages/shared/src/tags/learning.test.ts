import { describe, it, expect } from "vite-plus/test";

import { tagStatus, tagSupport } from "./learning.ts";
import type { TagVote } from "./learning.ts";

const now = Date.UTC(2026, 11, 26);
const pattern = "Monthly supplier invoice listing";
const votes = Array.from({ length: 6 }, (_, i): TagVote => ({
  categoryId: "finance",
  fileId: String(i),
  status: "APPLIED",
  reviewerId: 1 + (i % 2),
  example: pattern,
  decidedAt: new Date(now - i * 86_400_000),
  fingerprint: String(i),
  baseline: null,
  adjustment: null,
}));
describe("tagSupport", () => {
  it("withholds influence for one reviewer, duplicates, an isolated edit, a batch or unrelated feedback", () => {
    for (const rows of [
      votes.slice(0, 1),
      votes.map((v) => ({ ...v, reviewerId: 1 })),
      votes.map((v) => ({ ...v, fingerprint: "same" })),
      votes.map((v) => ({ ...v, decidedAt: new Date(now) })),
      votes.map((v) => ({ ...v, example: "Swimming pool cleaning checklist" })),
    ]) {
      expect(tagSupport(rows, pattern, now)).toMatchObject({ adjustment: 0, propose: false });
    }
  });
  it("requires agreement, decays with age and caps contributions in either direction", () => {
    const support = tagSupport(votes, pattern, now);
    expect(support.propose).toBe(true);
    expect(support.adjustment).toBeGreaterThan(0.09);
    expect(support.adjustment).toBeLessThanOrEqual(0.1);
    expect(tagSupport(votes.slice(0, 3), pattern, now).propose).toBe(false);
    expect(tagSupport(votes, pattern, now + 60 * 86_400_000).adjustment).toBeCloseTo(
      support.adjustment / 2,
    );
    expect(
      tagSupport(
        votes.map((v) => ({ ...v, status: "REMOVED" })),
        pattern,
        now,
      ).adjustment,
    ).toBeCloseTo(-support.adjustment);
    expect(
      tagSupport(
        votes.map((v, i) => (i < 2 ? { ...v, status: "REMOVED" } : v)),
        pattern,
        now,
      ).adjustment,
    ).toBe(0);
  });
  it("suspends an adjustment when it repeatedly changes a correct baseline to a wrong decision", () => {
    expect(
      tagSupport(
        votes.map((v) => ({ ...v, baseline: 0.87, adjustment: -0.09 })),
        pattern,
        now,
      ),
    ).toMatchObject({ adjustment: 0, suspended: true, propose: false });
  });
});
describe("tagStatus", () => {
  it("separates hidden, suggested and applied tags at the boundaries", () => {
    expect([0.49, 0.5, 0.849, 0.85].map(tagStatus)).toEqual([null, "UNSURE", "UNSURE", "APPLIED"]);
  });
});
