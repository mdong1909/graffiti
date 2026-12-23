import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getAppPlaces, getPlaceForPath } from "./app-places";

const namesFor = (role: TeamMemberRole | null) => getAppPlaces(role).map(({ name }) => name);

describe("getAppPlaces", () => {
  it("shows the admin panel only to those who manage the site", () => {
    expect(namesFor(TeamMemberRole.ADMIN)).toEqual(["Admin panel", "Settings"]);
    expect(namesFor(TeamMemberRole.COUNCIL)).toEqual(["Settings"]);
  });

  it("leaves someone with no membership their own settings", () => {
    expect(namesFor(null)).toEqual(["Settings"]);
  });
});

describe("getPlaceForPath", () => {
  it("finds the place a page is under", () => {
    expect(getPlaceForPath("/settings/security/passkeys")?.name).toBe("Settings");
    expect(getPlaceForPath("/admin/users/1")?.name).toBe("Admin panel");
  });

  it("is null for a tool's pages and a path that only starts alike", () => {
    expect(getPlaceForPath("/esignature")).toBeNull();
    expect(getPlaceForPath("/settingsx")).toBeNull();
  });
});
