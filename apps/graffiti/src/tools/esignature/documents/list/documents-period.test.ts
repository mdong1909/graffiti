import { describe, expect, it } from "vite-plus/test";

import { fromPeriodWindow, toPeriodWindow } from "./documents-period";

describe("toPeriodWindow", () => {
  it("shows an address's period as the window it means", () => {
    expect([null, "7d" as const, "14d" as const, "30d" as const].map(toPeriodWindow)).toEqual([
      "any",
      "7d",
      "2w",
      "30d",
    ]);
  });
});

describe("fromPeriodWindow", () => {
  it("writes the period the server reads, and nothing for any time", () => {
    expect((["any", "7d", "2w", "30d"] as const).map(fromPeriodWindow)).toEqual([
      null,
      "7d",
      "14d",
      "30d",
    ]);
  });
});
