import { describe, expect, it } from "vite-plus/test";

import { matchesSearch, rankBySearch } from "./search-match";

describe("matchesSearch", () => {
  it("matches a label containing the query whatever its case", () => {
    expect(matchesSearch("LOND", ["Europe/London"])).toBe(true);
  });

  it("matches words typed in any order across the label and keywords", () => {
    expect(matchesSearch("ada example", ["Ada Lovelace", "ada@example.com"])).toBe(true);
  });

  it("rejects an option missing one of the words", () => {
    expect(matchesSearch("ada paris", ["Ada Lovelace", "ada@example.com"])).toBe(false);
  });

  it("matches everything while nothing is typed", () => {
    expect(matchesSearch("   ", ["Anything"])).toBe(true);
  });
});

describe("rankBySearch", () => {
  const labels = ["Draft documents", "Settings", "Password", "Change theme"];

  it("puts labels containing the query first, earliest match first", () => {
    expect(rankBySearch(["Change theme", "Theme", "Dark Mode"], "theme", (label) => label)).toEqual(
      ["Theme", "Change theme"],
    );
  });

  it("finds an abbreviation whose letters appear in order", () => {
    expect(rankBySearch(labels, "setg", (label) => label)).toEqual(["Settings"]);
  });

  it("ranks a contained match above an in-order one", () => {
    expect(rankBySearch(["Pages", "Passive"], "pas", (label) => label)).toEqual([
      "Passive",
      "Pages",
    ]);
  });

  it("keeps every item in its order while nothing is typed", () => {
    expect(rankBySearch(labels, " ", (label) => label)).toEqual(labels);
  });
});
