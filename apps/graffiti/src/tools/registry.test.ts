import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getToolForPath, getTools, getVisibleTools } from "./registry";

describe("getTools", () => {
  it("finds a tool from its folder, and gives every tool an address of its own", () => {
    const hrefs = getTools().map((tool) => tool.href);

    expect(hrefs).toContain("/feed");
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

const namesFor = (role: TeamMemberRole | null) => getVisibleTools(role).map(({ name }) => name);

describe("getVisibleTools", () => {
  it("shows files to every role, and nothing to someone with no membership", () => {
    expect(namesFor(TeamMemberRole.ADMIN)).toContain("Files");
    expect(namesFor(TeamMemberRole.AGENT)).toContain("Files");
    expect(namesFor(TeamMemberRole.COUNCIL)).toContain("Files");
    expect(namesFor(null)).toEqual([]);
  });
});

describe("getToolForPath", () => {
  it("matches a tool's home and the pages under it, and no look-alike path", () => {
    expect(getToolForPath("/feed")?.name).toBe("Feed");
    expect(getToolForPath("/")?.name).toBe("Files");
    expect(getToolForPath("/files/file_1/edit")?.name).toBe("Files");
    expect(getToolForPath("/feeds")).toBeNull();
    expect(getToolForPath("/settings/profile")).toBeNull();
  });
});
