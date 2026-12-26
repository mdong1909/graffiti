import { describe, expect, it } from "vite-plus/test";

import { rankFiles } from "./rank-files";
import type { FileRow } from "./views";

const makeFile = (name: string, details: Partial<FileRow> = {}): FileRow => ({
  id: name,
  name,
  description: "",
  vendor: null,
  categories: [],
  unsureCategories: [],
  areCategoriesChecked: true,
  addedOn: "2026-01-01",
  addedBy: "Lorem Agent",
  signedOn: null,
  startsOn: null,
  endsOn: null,
  status: null,
  areDatesConfirmed: false,
  datesConfirmedBy: null,
  endedOn: null,
  endedBy: null,
  deletedOn: null,
  deletedBy: null,
  goneOn: null,
  canDelete: false,
  isPhoto: false,
  pdfId: "file_version_1",
  hasPreview: false,
  daysLeft: null,
  envelopeId: null,
  envelopeStatus: null,
  earlierEnvelopeIds: [],
  tenderId: null,
  lockedUntil: null,
  signedCount: 0,
  signerCount: 0,
  isYourTurn: false,
  issues: [],
  activity: [],
  signers: [],
  ...details,
});

const rankNames = (files: ReadonlyArray<FileRow>, words: string) =>
  rankFiles(files, words).map(({ name }) => name);

describe("rankFiles", () => {
  it("puts the whole name first, then its start, then a word in it, then the details, then the PDF", () => {
    const files = [
      makeFile("Minutes"),
      makeFile("Servicing", { vendor: "Lift Example" }),
      makeFile("Old lift"),
      makeFile("Lift contract"),
      makeFile("Lift"),
    ];

    expect(rankNames(files, "LIFT")).toEqual([
      "Lift",
      "Lift contract",
      "Old lift",
      "Servicing",
      "Minutes",
    ]);
  });

  it("prefers a name with some of the words to one with none", () => {
    const files = [
      makeFile("Servicing", { description: "The lift contract" }),
      makeFile("Lift maintenance"),
    ];

    expect(rankNames(files, "lift contract")).toEqual(["Lift maintenance", "Servicing"]);
  });

  it("keeps files that match equally well in the order they came", () => {
    const files = [makeFile("Lift 3"), makeFile("Lift 1"), makeFile("Lift 2")];

    expect(rankNames(files, "lift")).toEqual(["Lift 3", "Lift 1", "Lift 2"]);
  });
});
