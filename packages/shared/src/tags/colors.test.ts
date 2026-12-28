import { describe, expect, it } from "vite-plus/test";

import { pickTagColor, TAG_COLORS } from "./colors.ts";

describe("pickTagColor", () => {
  it("gives tags added one after another different colors until all are taken", () => {
    const used: Array<string> = [];

    for (const _ of TAG_COLORS) {
      used.push(pickTagColor(used));
    }

    expect(new Set(used).size).toBe(11);
  });

  it("then takes the one the fewest tags have", () => {
    expect(pickTagColor([...TAG_COLORS, ...TAG_COLORS.filter((color) => color !== "teal")])).toBe(
      "teal",
    );
  });

  it("never uses the colors of a file that's waiting or rejected", () => {
    expect(TAG_COLORS).not.toContain("orange");
    expect(TAG_COLORS).not.toContain("red");
  });
});
