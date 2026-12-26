import { IdentityConfirmationMethod } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { assertSessionConfirmed } from "./execute-tsp-sign.server";

const MEMBER = { type: "ACCOUNT", userId: 1, isActive: true } as const;

describe("assertSessionConfirmed", () => {
  it("accepts a signed-in member without extra proof when no code is required", () => {
    expect(assertSessionConfirmed({ confirmedWith: null }, MEMBER, false)).toEqual({
      confirmedWith: undefined,
    });
  });

  it("refuses a member whose session was prepared without a confirmation", () => {
    expect(() => assertSessionConfirmed({ confirmedWith: null }, MEMBER, true)).toThrow(
      "Confirm who you are",
    );
  });

  it("answers how a member confirmed", () => {
    expect(
      assertSessionConfirmed({ confirmedWith: IdentityConfirmationMethod.PASSKEY }, MEMBER, true),
    ).toEqual({ confirmedWith: IdentityConfirmationMethod.PASSKEY });
  });

  it("asks nothing of a vendor", () => {
    expect(assertSessionConfirmed({ confirmedWith: null }, { type: "LINK" }, true)).toEqual({
      confirmedWith: undefined,
    });
  });
});
