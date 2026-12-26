import { describe, expect, it } from "vite-plus/test";

import { getDay, getShownStatus } from "./file-status";

const labelOf = (file: Parameters<typeof getShownStatus>[0]) => getShownStatus(file)?.label;

describe("getShownStatus", () => {
  it("is Signed once the signed PDF is in, how its request stands before that, and nothing for an upload", () => {
    expect(labelOf({ signedOn: "2027-03-31", envelopeStatus: null })).toBe("Signed");
    expect(labelOf({ signedOn: null, envelopeStatus: "COMPLETED" })).toBe("Signed");
    expect(labelOf({ signedOn: null, envelopeStatus: "PENDING" })).toBe("Pending");
    expect(getShownStatus({ signedOn: null, envelopeStatus: null })).toBeNull();
  });
});

describe("getDay", () => {
  it("is the day in the estate's time zone, not in UTC", () => {
    const lateEvening = new Date("2027-03-31T17:00:00Z");

    expect(getDay(lateEvening, "Asia/Singapore")).toBe("2027-04-01");
    expect(getDay(lateEvening, "UTC")).toBe("2027-03-31");
  });
});
