import { describe, expect, it } from "vite-plus/test";

import { limitLevel } from "./limitLevel.ts";

describe("limitLevel", () => {
  it("warns from 75% of a limit, and is bad from 90%", () => {
    expect([0, 0.749, 0.75, 0.899, 0.9, 1.4].map(limitLevel)).toEqual([
      "ok",
      "ok",
      "warn",
      "warn",
      "bad",
      "bad",
    ]);
  });
});
