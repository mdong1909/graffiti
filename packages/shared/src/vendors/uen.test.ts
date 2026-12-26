import { describe, expect, it } from "vite-plus/test";

import { isUen } from "./uen.ts";

describe("isUen", () => {
  it.each(["12345678X", "201912345K", "T08GB0001A", " 2019 12345k "])("takes %s", (text) => {
    expect(isUen(text)).toBe(true);
  });

  it.each(["", "1234567X", "2019123456", "301912345K", "T08G10001A", "201912345K1"])(
    "refuses %s",
    (text) => {
      expect(isUen(text)).toBe(false);
    },
  );
});
