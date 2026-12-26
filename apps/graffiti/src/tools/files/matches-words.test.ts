import { describe, expect, it } from "vite-plus/test";

import { matchesWords } from "./matches-words";
import type { FileRow } from "./views";

const LIFTS: FileRow = {
  id: "file_1",
  name: "Maintenance contract",
  description: "Monthly servicing, with a two-hour call-out.",
  vendor: "Up and Down Example",
  categories: ["Finance", "Lifts"],
  unsureCategories: [],
  areCategoriesChecked: true,
  addedOn: "2025-01-06",
  addedBy: "Lorem Agent",
  signedOn: "2025-01-06",
  startsOn: "2025-01-10",
  endsOn: "2027-01-09",
  status: "ongoing",
  areDatesConfirmed: true,
  datesConfirmedBy: "Namey McFakerson",
  endedOn: null,
  endedBy: null,
  deletedOn: null,
  deletedBy: null,
  goneOn: null,
  canDelete: false,
  isPhoto: false,
  pdfId: "file_version_1",
  hasPreview: false,
  daysLeft: 379,
  envelopeId: "envelope_1",
  envelopeStatus: "COMPLETED",
  earlierEnvelopeIds: [],
  tenderId: null,
  lockedUntil: null,
  signedCount: 1,
  signerCount: 1,
  isYourTurn: false,
  issues: [],
  activity: [],
  signers: [],
};

describe("matchesWords", () => {
  it.each([
    ["nothing typed", " "],
    ["the vendor", "up and down"],
    ["a category and status, in any order", "ONGOING lifts"],
    ["a day as it is shown", "Jan 9, 2027"],
    ["who added it", "lorem"],
    ["words from different places", "call-out namey 2025"],
  ])("finds a contract by %s", (_, words) => {
    expect(matchesWords(LIFTS, words)).toBe(true);
  });

  it("finds a file by its request's status, in the words people have for it, and by its signers", () => {
    const pending: FileRow = {
      ...LIFTS,
      status: null,
      envelopeStatus: "PENDING",
      signers: ["Testy Placeholder", "testy@example.com"],
    };

    expect(matchesWords(pending, "pending")).toBe(true);
    expect(matchesWords(pending, "waiting testy@")).toBe(true);
    expect(matchesWords(LIFTS, "testy")).toBe(false);
    expect(matchesWords(LIFTS, "waiting")).toBe(false);
  });

  it("finds a file by Signed once everyone has signed, before the signed PDF is made too", () => {
    const pending: FileRow = {
      ...LIFTS,
      status: null,
      envelopeStatus: "PENDING",
    };

    expect(matchesWords(LIFTS, "signed")).toBe(true);
    expect(matchesWords(pending, "signed")).toBe(true);
    expect(matchesWords({ ...pending, signerCount: 2 }, "signed")).toBe(false);
  });

  it("finds a contract by any part of a day, in every month", () => {
    const months = [
      "jan",
      "feb",
      "mar",
      "apr",
      "may",
      "jun",
      "jul",
      "aug",
      "sep",
      "oct",
      "nov",
      "dec",
    ];

    for (const [at, month] of months.entries()) {
      const number = String(at + 1).padStart(2, "0");
      const file = { ...LIFTS, endsOn: `2031-${number}-28` };

      for (const words of [
        `${month} 28, 2031`,
        `2031-${number}-28`,
        `-${number}-2`,
        "28,",
        "031",
      ]) {
        expect(matchesWords(file, words), words).toBe(true);
      }

      expect(matchesWords(LIFTS, `${month} 28,`), month).toBe(false);
    }
  });

  it("needs every word", () => {
    expect(matchesWords(LIFTS, "lifts cleaning")).toBe(false);
  });
});
