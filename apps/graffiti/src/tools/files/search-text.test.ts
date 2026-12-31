import { describe, expect, it } from "vite-plus/test";

import { buildSearchText, readSearchText } from "./search-text";

const LIMIT = 400_000;

const toBytes = (text: string) => new TextEncoder().encode(text);

describe("buildSearchText", () => {
  it("cuts what search can't index, between characters", () => {
    const text = buildSearchText(["a", "石".repeat(LIMIT)]);

    expect(toBytes(text).length).toBeLessThanOrEqual(LIMIT);
    expect(text.startsWith("a\f石")).toBe(true);
    expect(text.endsWith("石")).toBe(true);
  });

  it("keeps a place for a page without words, and is empty when no page has any", () => {
    expect(buildSearchText(["", "gate", "a\fb"])).toBe("\fgate\fa b");
    expect(buildSearchText(["", " "])).toBe("");
  });
});

describe("readSearchText", () => {
  it("drops the null characters the database refuses, and anything past the limit", async () => {
    expect(await readSearchText(new File(["ga\0te"], "text.txt"))).toBe("gate");
    expect((await readSearchText(new File(["x ".repeat(LIMIT)], "text.txt")))?.length).toBeLessThan(
      LIMIT,
    );
  });

  it("keeps the breaks of first pages that have no words", async () => {
    expect(await readSearchText(new File(["\f\fgate"], "text.txt"))).toBe("\f\fgate");
  });

  it("is null when there are no words", async () => {
    expect(await readSearchText(null)).toBe(null);
    expect(await readSearchText(new File([" \n\f"], "text.txt"))).toBe(null);
  });
});
