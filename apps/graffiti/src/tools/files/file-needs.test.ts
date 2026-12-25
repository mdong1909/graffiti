import { describe, expect, it } from "vite-plus/test";

import { formatDaysLeft, getFileNeed } from "./file-needs";

const AGENT = { canSend: true, canManage: true };
const COUNCIL = { canSend: false, canManage: false };

const ONGOING: Parameters<typeof getFileNeed>[0] = {
  isYourTurn: false,
  hasSignerLeft: false,
  envelopeStatus: "COMPLETED",
  status: "ongoing",
  daysLeft: 200,
  unsureCategories: [],
};

describe("getFileNeed", () => {
  it("puts signing first, for anyone whose turn it is", () => {
    const file = { ...ONGOING, status: null, envelopeStatus: "PENDING", isYourTurn: true } as const;

    expect(getFileNeed(file, COUNCIL)).toBe("sign");
    expect(getFileNeed({ ...file, isYourTurn: false }, AGENT)).toBeNull();
  });

  it("asks only the people who send contracts about refusals and drafts", () => {
    const refused = { ...ONGOING, status: null, envelopeStatus: "REJECTED" } as const;
    const draft = { ...ONGOING, status: null, envelopeStatus: "DRAFT" } as const;

    expect(getFileNeed(refused, AGENT)).toBe("refused");
    expect(getFileNeed(draft, AGENT)).toBe("draft");
    expect(getFileNeed(refused, COUNCIL)).toBeNull();
    expect(getFileNeed(draft, COUNCIL)).toBeNull();
  });

  it("asks for another signer when one who still has to sign left", () => {
    const stuck = {
      ...ONGOING,
      status: null,
      envelopeStatus: "PENDING",
      hasSignerLeft: true,
    } as const;

    expect(getFileNeed(stuck, AGENT)).toBe("replace");
    expect(getFileNeed(stuck, COUNCIL)).toBeNull();
    expect(getFileNeed({ ...stuck, isYourTurn: true }, AGENT)).toBe("sign");
  });

  it("warns in a contract's last 30 days, and not once it has ended", () => {
    expect(getFileNeed({ ...ONGOING, daysLeft: 31 }, AGENT)).toBeNull();
    expect(getFileNeed({ ...ONGOING, daysLeft: 30 }, AGENT)).toBe("ending");
    expect(getFileNeed({ ...ONGOING, daysLeft: 0 }, AGENT)).toBe("ending");
    expect(getFileNeed({ ...ONGOING, daysLeft: 0 }, COUNCIL)).toBeNull();
    expect(getFileNeed({ ...ONGOING, status: "ended", daysLeft: -1 }, AGENT)).toBeNull();
  });

  it("asks a manager to say when the AI wasn't sure, after anything more pressing", () => {
    const unsure = { ...ONGOING, unsureCategories: ["Finance"] };

    expect(getFileNeed(unsure, AGENT)).toBe("category");
    expect(getFileNeed({ ...unsure, daysLeft: 3 }, AGENT)).toBe("ending");
    expect(getFileNeed(unsure, COUNCIL)).toBeNull();
  });
});

describe("formatDaysLeft", () => {
  it("says the last days in words", () => {
    expect([0, 1, 12].map(formatDaysLeft)).toEqual(["Ends today", "1 day left", "12 days left"]);
  });
});
