import { describe, expect, it } from "vite-plus/test";

import { judgeDrag } from "./accept.ts";

const PDF = { kind: "file", type: "application/pdf" };
const VIDEO = { kind: "file", type: "video/mp4" };

describe("judgeDrag", () => {
  it("takes the files that fit when another among them doesn't, and counts only those", () => {
    expect(judgeDrag("application/pdf", [PDF, VIDEO, PDF])).toEqual({ state: "over", count: 2 });
  });

  it("refuses a drag with no file that fits", () => {
    expect(judgeDrag("application/pdf", [VIDEO, VIDEO])).toEqual({ state: "refused", count: 0 });
  });

  it("refuses them all for one that doesn't fit when they're taken together", () => {
    expect(judgeDrag("application/pdf", [PDF, VIDEO], { together: true }).state).toBe("refused");
    expect(judgeDrag("application/pdf", [PDF, PDF], { together: true }).state).toBe("over");
  });

  it("takes a drag whose files aren't listed yet", () => {
    expect(judgeDrag("application/pdf", [])).toEqual({ state: "over", count: 0 });
  });
});
