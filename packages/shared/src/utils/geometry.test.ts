import { describe, expect, it } from "vite-plus/test";

import { ignoreRounding } from "./geometry.ts";

const BOX = { positionX: 12.3, positionY: 45.6, width: 20, height: 5 };

describe("ignoreRounding", () => {
  it("puts back each value that only rounding changed, and keeps a real change", () => {
    const next = {
      positionX: 12.300000000000002,
      positionY: 45.599999999999994,
      width: 20.01,
      height: 5.000000000000001,
    };

    expect(ignoreRounding(BOX, next)).toEqual({ ...BOX, width: 20.01 });
  });
});
