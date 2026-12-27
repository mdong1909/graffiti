import { describe, expect, it } from "vite-plus/test";

import { filterByCategories } from "./file-categories";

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
