import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getPlaceForPath, getSearchedPlaces } from "./app-places";

const namesFor = (access: MemberAccess | null) => getSearchedPlaces(access).map(({ name }) => name);

describe("getSearchedPlaces", () => {
  it("finds the estate's settings only for those who may change some of them", () => {
    expect(namesFor({ role: EstateMemberRole.COUNCIL, isAdmin: true })).toEqual([
      "Settings",
      "Estate settings",
    ]);
    expect(namesFor({ role: EstateMemberRole.AGENT, isAdmin: false })).toEqual([
      "Settings",
      "Estate settings",
    ]);
    expect(namesFor({ role: EstateMemberRole.COUNCIL, isAdmin: false })).toEqual([
      "Settings",
      "Estate settings",
    ]);
  });

  it("leaves someone with no membership their own settings", () => {
    expect(namesFor(null)).toEqual(["Settings"]);
  });
});

describe("getPlaceForPath", () => {
  it("finds the place a page is under", () => {
    expect(getPlaceForPath("/settings/security/passkeys")?.name).toBe("Settings");
    expect(getPlaceForPath("/settings/estate")?.name).toBe("Settings");
  });

  it("is null for a tool's pages and a path that only starts alike", () => {
    expect(getPlaceForPath("/esignature")).toBeNull();
    expect(getPlaceForPath("/settingsx")).toBeNull();
  });
});
