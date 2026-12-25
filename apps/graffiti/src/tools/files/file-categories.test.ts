import { describe, expect, it } from "vite-plus/test";

import { filterByCategories, formatCategories, getCategoryOptions } from "./file-categories";

describe("formatCategories", () => {
  it("names the ones a file is in, then the ones the AI isn't sure of", () => {
    expect(
      formatCategories({
        categories: ["Finance", "Lifts"],
        unsureCategories: ["Security"],
      }),
    ).toBe("Finance, Lifts, Security?");
  });

  it("says when a file has none", () => {
    expect(
      formatCategories({
        categories: [],
        unsureCategories: [],
      }),
    ).toBe("No category");
  });
});

describe("getCategoryOptions", () => {
  it("counts a file in each of its categories, and keeps the empty ones", () => {
    const categories = [
      { id: "a", name: "Finance", description: "" },
      { id: "b", name: "Lifts", description: "" },
      { id: "c", name: "Security", description: "" },
    ];
    const files = [{ categories: ["Finance", "Lifts"] }, { categories: ["Lifts"] }];

    expect(getCategoryOptions(categories, files)).toEqual([
      { value: "a", label: "Finance", count: 1 },
      { value: "b", label: "Lifts", count: 2 },
      { value: "c", label: "Security", count: 0 },
    ]);
  });
});

describe("filterByCategories", () => {
  const finance = { id: "a", name: "Finance", description: "" };
  const lifts = { id: "b", name: "Lifts", description: "" };
  const files = [
    { id: 1, categories: ["Finance", "Lifts"] },
    { id: 2, categories: ["Lifts"] },
    { id: 3, categories: ["Security"] },
    { id: 4, categories: [] },
  ];
  const idsIn = (picked: Array<typeof finance>) =>
    filterByCategories(files, picked).map(({ id }) => id);

  it("keeps a file that is in any of the picked ones", () => {
    expect(idsIn([finance])).toEqual([1]);
    expect(idsIn([finance, lifts])).toEqual([1, 2]);
  });

  it("keeps every file when none is picked", () => {
    expect(idsIn([])).toEqual([1, 2, 3, 4]);
  });
});
