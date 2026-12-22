import { describe, expect, it } from "vite-plus/test";

import { TeamMemberRole } from "../records/enums.ts";
import {
  findActiveSettingsNav,
  findActiveSettingsNavItem,
  getAdminNavGroups,
  getSettingsNavCrumbs,
  getSettingsNavGroups,
  getSettingsScope,
} from "./settings-nav.ts";
import type { SettingsNavGroup, SettingsNavItem } from "./settings-nav.ts";

describe("findActiveSettingsNavItem", () => {
  const adminItems = getAdminNavGroups().flatMap((group) => group.items);

  it("matches sub-routes and extra paths of an item but not paths that only share its prefix", () => {
    expect(findActiveSettingsNavItem(adminItems, "/admin/users/42")?.key).toBe("users");
    expect(findActiveSettingsNavItem(adminItems, "/admin/teams/7")?.key).toBe("teams");
    expect(findActiveSettingsNavItem(adminItems, "/admin/usersettings")).toBeNull();
  });
});

const getCrumbMessages = (groups: Array<SettingsNavGroup>, pathname: string) =>
  getSettingsNavCrumbs(findActiveSettingsNav(groups, pathname));

describe("getSettingsNavCrumbs", () => {
  it("prefixes sub-nav pages with their parent, which shares its first child path", () => {
    const { team } = getSettingsNavGroups({
      role: TeamMemberRole.ADMIN,
    });

    const groups = team ? [team] : [];

    expect(getCrumbMessages(groups, "/settings/email")).toEqual(["Preferences", "Email"]);
    expect(getCrumbMessages(groups, "/settings/document")).toEqual(["Preferences", "General"]);
    expect(getCrumbMessages(groups, "/settings/members")).toEqual(["Members"]);
  });

  it("uses the nearest parent when a list has several sub-nav sections", () => {
    const items: Array<SettingsNavItem> = [
      { key: "first", path: "/first", label: "First", isSubNavParent: true },
      { key: "first-child", path: "/first", label: "First child", isSubNav: true },
      { key: "flat", path: "/flat", label: "Flat" },
      { key: "second", path: "/second", label: "Second", isSubNavParent: true },
      { key: "second-child", path: "/second", label: "Second child", isSubNav: true },
    ];

    expect(getCrumbMessages([{ scope: "admin", items }], "/second")).toEqual([
      "Second",
      "Second child",
    ]);
  });
});

const hasTeamSettings = (role: TeamMemberRole | null) =>
  getSettingsNavGroups({ role }).team !== null;

describe("getSettingsNavGroups", () => {
  it("offers the team's settings only to a role that manages the estate", () => {
    expect(hasTeamSettings(TeamMemberRole.ADMIN)).toBe(true);
    expect(hasTeamSettings(TeamMemberRole.AGENT)).toBe(false);
    expect(hasTeamSettings(TeamMemberRole.COUNCIL)).toBe(false);
    expect(hasTeamSettings(null)).toBe(false);
  });
});

describe("getSettingsScope", () => {
  it("counts every page of the team's group as the team's, and the account's as the person's", () => {
    const { team, account } = getSettingsNavGroups({ role: TeamMemberRole.ADMIN });

    expect(new Set(team?.items.map((item) => getSettingsScope(item.path)))).toEqual(
      new Set(["team"]),
    );
    expect(new Set(account.items.map((item) => getSettingsScope(item.path)))).toEqual(
      new Set(["account"]),
    );
  });
});
