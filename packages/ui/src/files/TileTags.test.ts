import { describe, expect, it } from "vite-plus/test";

import { countThatFit } from "./TileTags.tsx";

describe("countThatFit", () => {
  it("shows the tags that fit on a tile's line and leaves out the rest", () => {
    expect(countThatFit(["Lifts", "Finance"])).toBe(2);
    expect(countThatFit(["Contract", "Landscaping", "Finance"])).toBe(2);
    expect(countThatFit(["Building repairs", "Waterproofing"])).toBe(1);
  });

  it("always shows the first, however long", () => {
    expect(countThatFit(["Correspondence with the managing agent", "Finance"])).toBe(1);
  });

  it("shows none of none", () => {
    expect(countThatFit([])).toBe(0);
  });
});
