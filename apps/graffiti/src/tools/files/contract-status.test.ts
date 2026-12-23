import { describe, expect, it } from "vite-plus/test";

import { getContractStatus, getDay } from "./contract-status";

const lasting = (endsOn: string | null, endedAt: Date | null = null) => ({ endsOn, endedAt });

describe("getContractStatus", () => {
  it("is ongoing through the last day, and ended the day after", () => {
    expect(getContractStatus(lasting("2027-03-31"), "2027-03-31")).toBe("ongoing");
    expect(getContractStatus(lasting("2027-03-31"), "2027-04-01")).toBe("ended");
  });

  it("is ongoing with no last day until someone ends it", () => {
    expect(getContractStatus(lasting(null), "2099-01-01")).toBe("ongoing");
    expect(getContractStatus(lasting(null, new Date()), "2027-01-01")).toBe("ended");
  });

  it("is ended early when someone ends it before its last day", () => {
    expect(getContractStatus(lasting("2027-03-31", new Date()), "2027-01-01")).toBe("ended");
  });
});

describe("getDay", () => {
  it("is the day in the estate's time zone, not in UTC", () => {
    const lateEvening = new Date("2027-03-31T17:00:00Z");

    expect(getDay(lateEvening, "Asia/Singapore")).toBe("2027-04-01");
    expect(getDay(lateEvening, "UTC")).toBe("2027-03-31");
  });
});
