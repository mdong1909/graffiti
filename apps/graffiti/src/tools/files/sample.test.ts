import { describe, expect, it } from "vite-plus/test";

import { buildSampleText, needsPictures } from "./sample";

describe("buildSampleText", () => {
  it("gives the start of each page that has text, by its number", () => {
    const text = buildSampleText(["Minutes of the 1st meeting", "2", "x".repeat(400)], 3);

    expect(text.split("\n")).toEqual([
      "A PDF with 3 pages. The start of each page that has text:",
      "[page 1] Minutes of the 1st meeting",
      `[page 3] ${"x".repeat(300)}`,
    ]);
  });

  it("keeps every page and takes less from each when they don't fit", () => {
    const text = buildSampleText(
      Array.from({ length: 200 }, () => "費".repeat(300)),
      200,
    );

    expect(new TextEncoder().encode(text).length).toBeLessThan(30_100);
    expect(text).toContain("[page 200] 費費費");
  });

  it("preserves policy details below the heading and requests pictures for a scanned cover", () => {
    const cover = "A".repeat(1800) + " Issuer";
    expect(buildSampleText([cover], 1)).toContain("Issuer");
    expect(needsPictures(["", cover])).toBe(true);
  });

  it("says so when no page has text", () => {
    expect(buildSampleText(["", "12"], 2)).toContain("None. The pages are scanned");
  });
});

describe("needsPictures", () => {
  it("asks for them when there is hardly any text", () => {
    expect(needsPictures(["", "Page 2", ""])).toBe(true);
    expect(needsPictures(["x".repeat(600), ""])).toBe(false);
  });

  it("asks for them when a long scan has only page numbers, which the sample leaves out", () => {
    const pages = Array.from({ length: 100 }, (_, index) => `Page ${index + 1} of 100`);

    expect(needsPictures(pages)).toBe(true);
  });
});
