import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getToolForPath, getTools, getVisibleTools, isToolLocked } from "./registry";

describe("getTools", () => {
  it("finds a tool from its folder, and gives every tool an address of its own", () => {
    const hrefs = getTools().map((tool) => tool.href);

    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("lists home, files and issues, then the rest by name", () => {
    const [first, second, third, ...rest] = getTools().map(({ name }) => name);

    expect([first, second, third]).toEqual(["Home", "Files", "Issues"]);
    expect(rest).toEqual(rest.toSorted((a, b) => a.localeCompare(b)));
  });
});

const namesFor = (access: MemberAccess | null) => getVisibleTools(access).map(({ name }) => name);

describe("getVisibleTools", () => {
  it("shows files to every role, and nothing to someone with no membership", () => {
    expect(namesFor({ role: EstateMemberRole.AGENT, isAdmin: false })).toContain("Files");
    expect(namesFor({ role: EstateMemberRole.COUNCIL, isAdmin: false })).toContain("Files");
    expect(namesFor(null)).toEqual([]);
  });
});

const lockedFor = (team: { hasMap: boolean }) =>
  getTools().flatMap((tool) => (isToolLocked(tool, team) ? [tool.name] : []));

describe("isToolLocked", () => {
  it("locks only the map, until the estate has one", () => {
    expect(lockedFor({ hasMap: false })).toEqual(["Map"]);
    expect(lockedFor({ hasMap: true })).toEqual([]);
  });
});

describe("getToolForPath", () => {
  it("matches a tool's home and the pages under it, and no look-alike path", () => {
    expect(getToolForPath("/")?.name).toBe("Home");
    expect(getToolForPath("/files")?.name).toBe("Files");
    expect(getToolForPath("/files/file_1/edit")?.name).toBe("Files");
    expect(getToolForPath("/filesystem")).toBeNull();
    expect(getToolForPath("/settings/profile")).toBeNull();
  });
});
