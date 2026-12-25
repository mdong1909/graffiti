import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getToolForPath, getTools, getVisibleTools } from "./registry";

describe("getTools", () => {
  it("finds the signing tool from its folder, and gives every tool an address of its own", () => {
    const hrefs = getTools().map((tool) => tool.href);

    expect(hrefs).toContain("/esignature");
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("keeps a tool's links inside the tool", () => {
    for (const tool of getTools()) {
      for (const link of tool.links ?? []) {
        expect(getToolForPath(link.href.split("?")[0]), link.label).toBe(tool);
      }
    }
  });
});

const namesFor = (role: TeamMemberRole | null) => getVisibleTools(role).map(({ name }) => name);

describe("getVisibleTools", () => {
  it("shows signing to every role, and nothing to someone with no membership", () => {
    expect(namesFor(TeamMemberRole.ADMIN)).toContain("eSignature");
    expect(namesFor(TeamMemberRole.AGENT)).toContain("eSignature");
    expect(namesFor(TeamMemberRole.COUNCIL)).toContain("eSignature");
    expect(namesFor(null)).toEqual([]);
  });
});

describe("getToolForPath", () => {
  it("matches a tool's home and the pages under it, and no look-alike path", () => {
    expect(getToolForPath("/esignature")?.name).toBe("eSignature");
    expect(getToolForPath("/esignature/envelope_1/edit")?.name).toBe("eSignature");
    expect(getToolForPath("/")?.name).toBe("Files");
    expect(getToolForPath("/files/file_1/edit")?.name).toBe("Files");
    expect(getToolForPath("/esignatures")).toBeNull();
    expect(getToolForPath("/settings/profile")).toBeNull();
  });
});
