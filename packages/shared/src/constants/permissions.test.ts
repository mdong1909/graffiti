import { describe, expect, it } from "vite-plus/test";

import { TeamMemberRole } from "../records/enums.ts";
import { getRolesWithPermission, hasPermission } from "./permissions.ts";

describe("getRolesWithPermission", () => {
  it("lets both roles see documents and only agents send them", () => {
    expect(getRolesWithPermission("esignature.view")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("esignature.send")).toEqual(["AGENT"]);
  });

  it("lets both roles see and tag files and only agents manage them", () => {
    expect(getRolesWithPermission("files.view")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("files.tag")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("files.manage")).toEqual(["AGENT"]);
  });

  it("lets both roles read the feed", () => {
    expect(getRolesWithPermission("feed.view")).toEqual(["AGENT", "COUNCIL"]);
  });
});

describe("hasPermission", () => {
  it("keeps people, settings, analytics and accounts to admins, whatever their role", () => {
    for (const permission of [
      "people.manage",
      "estate.manage",
      "estate.analytics",
      "site.manage",
    ] as const) {
      for (const role of [TeamMemberRole.AGENT, TeamMemberRole.COUNCIL]) {
        expect(hasPermission({ role, isAdmin: true }, permission)).toBe(true);
        expect(hasPermission({ role, isAdmin: false }, permission)).toBe(false);
      }
    }
  });

  it("gives an admin nothing else their role doesn't", () => {
    const { AGENT, COUNCIL } = TeamMemberRole;

    expect(hasPermission({ role: AGENT, isAdmin: true }, "esignature.send")).toBe(true);
    expect(hasPermission({ role: COUNCIL, isAdmin: true }, "esignature.send")).toBe(false);
    expect(hasPermission({ role: COUNCIL, isAdmin: true }, "files.manage")).toBe(false);
  });
});
