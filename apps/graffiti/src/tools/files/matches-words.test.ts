import { describe, expect, it } from "vite-plus/test";

import { matchesWords } from "./matches-words";

const LIFTS = {
  id: "filed_document_1",
  name: "Maintenance contract",
  description: "Monthly servicing, with a two-hour call-out.",
  vendor: "Up and Down Example",
  area: "Lifts",
  signedOn: "2025-01-06",
  startsOn: "2025-01-10",
  endsOn: "2027-01-09",
  status: "ongoing",
  areDatesConfirmed: true,
  datesConfirmedBy: "Namey McFakerson",
  endedOn: null,
  endedBy: null,
  sourceId: "envelope_1",
  files: [{ id: "filed_document_file_1", title: "Spare parts.pdf" }],
} as const;

describe("matchesWords", () => {
  it.each([
    ["nothing typed", " "],
    ["the vendor", "up and down"],
    ["the area and status, in any order", "ONGOING lifts"],
    ["a day as it is shown", "Jan 9, 2027"],
    ["one of its files", "spare"],
    ["words from different places", "call-out namey 2025"],
  ])("finds a contract by %s", (_, words) => {
    expect(matchesWords(LIFTS, words)).toBe(true);
  });

  it("needs every word", () => {
    expect(matchesWords(LIFTS, "lifts cleaning")).toBe(false);
  });
});
