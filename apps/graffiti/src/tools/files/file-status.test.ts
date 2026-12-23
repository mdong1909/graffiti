import { describe, expect, it } from "vite-plus/test";

import { getFileStatus, getDay } from "./file-status";

const lasting = (endsOn: string | null, endedAt: Date | null = null) => ({
  signedAt: new Date("2026-12-10"),
  startsOn: null,
  endsOn,
  endedAt,
});

describe("getFileStatus", () => {
  it("is ongoing through the last day, and ended the day after", () => {
    expect(getFileStatus(lasting("2027-03-31"), "2027-03-31")).toBe("ongoing");
    expect(getFileStatus(lasting("2027-03-31"), "2027-04-01")).toBe("ended");
  });

  it("is ongoing with no last day until someone ends it", () => {
    expect(getFileStatus(lasting(null), "2099-01-01")).toBe("ongoing");
    expect(getFileStatus(lasting(null, new Date()), "2027-01-01")).toBe("ended");
  });

  it("is ended early when someone ends it before its last day", () => {
    expect(getFileStatus(lasting("2027-03-31", new Date()), "2027-01-01")).toBe("ended");
  });
});

describe("a file that was never signed here", () => {
  const upload = { ...lasting(null), signedAt: null };

  it("has no status until someone gives it dates", () => {
    expect(getFileStatus(upload, "2027-01-01")).toBeNull();
    expect(getFileStatus({ ...upload, startsOn: "2027-01-01" }, "2027-01-01")).toBe("ongoing");
  });
});

describe("getDay", () => {
  it("is the day in the estate's time zone, not in UTC", () => {
    const lateEvening = new Date("2027-03-31T17:00:00Z");

    expect(getDay(lateEvening, "Asia/Singapore")).toBe("2027-04-01");
    expect(getDay(lateEvening, "UTC")).toBe("2027-03-31");
  });
});
