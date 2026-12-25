import { describe, expect, it } from "vite-plus/test";

import { getStatusOptions, getVendorBadge } from "./tender-status";

describe("getStatusOptions", () => {
  it("counts each tender once, and tells a closed one with bids from one without", () => {
    const options = getStatusOptions([
      { isClosed: false, bidCount: 0 },
      { isClosed: false, bidCount: 2 },
      { isClosed: true, bidCount: 1 },
      { isClosed: true, bidCount: 0 },
    ]);

    expect(options.map(({ label, count }) => [label, count])).toEqual([
      ["Accepting", 2],
      ["Closed", 1],
      ["No bids", 1],
    ]);
  });
});

describe("getVendorBadge", () => {
  const vendor = { isInviteSent: true, hasDeclined: false, hasBid: false };

  it.each([
    [{ ...vendor, hasBid: true }, false, "Bid sent"],
    [{ ...vendor, hasDeclined: true }, true, "Declined"],
    [{ ...vendor, isInviteSent: false }, false, "Email not sent"],
    [vendor, false, "Invited"],
    [vendor, true, "No bid"],
  ])("reads %o, closed: %s, as %s", (standing, isClosed, label) => {
    expect(getVendorBadge(standing, isClosed).label).toBe(label);
  });
});
