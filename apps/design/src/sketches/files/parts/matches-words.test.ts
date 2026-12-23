import { describe, expect, it } from "vite-plus/test";

import { FILED_CONTRACTS } from "./filed-contracts";
import { matchesWords } from "./matches-words";

const find = (words: string) =>
  FILED_CONTRACTS.filter((contract) =>
    matchesWords(contract, contract.id === "lifts" ? "Spare parts are included." : "", words),
  ).map(({ id }) => id);

describe("matchesWords", () => {
  it("finds everything with nothing typed", () => {
    expect(find(" ")).toHaveLength(FILED_CONTRACTS.length);
  });

  it.each([
    ["the vendor", "bugs begone", ["pest"]],
    ["the area", "fire safety", ["fire"]],
    ["the status", "ended housekeeping", ["cleaning-old"]],
    ["a day as it is shown", "Mar 31, 2027", ["guards"]],
    ["one of its files", "warranty scope", ["roof"]],
    ["words in the PDF", "spare parts", ["lifts"]],
    ["words from different places, in any order", "2027 cleaning spotless", ["housekeeping"]],
  ])("finds a contract by %s", (_, words, ids) => {
    expect(find(words)).toEqual(ids);
  });
});
