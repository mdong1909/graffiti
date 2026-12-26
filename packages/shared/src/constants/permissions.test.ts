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

  it("lets both roles put things on the map and keeps importing it to admins", () => {
    expect(getRolesWithPermission("map.annotate")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("map.manage")).toEqual([]);
  });

  it("lets both roles see and change equipment", () => {
    expect(getRolesWithPermission("equipment.view")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("equipment.update")).toEqual(["AGENT", "COUNCIL"]);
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

  it("gives a council member who is an admin what only agents may otherwise do", () => {
    for (const permission of ["esignature.send", "files.manage", "tenders.manage"] as const) {
      expect(hasPermission({ role: TeamMemberRole.COUNCIL, isAdmin: true }, permission)).toBe(true);
      expect(hasPermission({ role: TeamMemberRole.COUNCIL, isAdmin: false }, permission)).toBe(
        false,
      );
    }
  });

  it("gives a role this version doesn't know nothing", () => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the database can have one from a newer version
    const role = "TENANT" as TeamMemberRole;

    expect(hasPermission({ role, isAdmin: false }, "files.view")).toBe(false);
  });
});
