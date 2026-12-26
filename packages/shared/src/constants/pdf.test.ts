import { describe, expect, it } from "vite-plus/test";

import { getSignatureFontFamily } from "./pdf.ts";

const expectNotoChain = (family: string) => {
  expect(family).toContain('"Noto Sans"');
  expect(family).toContain('"Noto Sans Chinese"');
  expect(family).toContain('"Noto Sans Japanese"');
  expect(family).toContain('"Noto Sans Korean"');
  expect(family).toContain("sans-serif");
  expect(family).not.toContain("Caveat");
};

const expectCaveat = (family: string) => expect(family).toBe("Caveat");

describe("getSignatureFontFamily", () => {
  it("returns Caveat for ASCII-only text", () => {
    expectCaveat(getSignatureFontFamily("John Doe"));
    expectCaveat(getSignatureFontFamily(""));
  });

  it("returns the Noto chain for any non-ASCII character", () => {
    expectNotoChain(getSignatureFontFamily("François"));
    expectNotoChain(getSignatureFontFamily("中文签名"));
  });
});
