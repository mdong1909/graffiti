import { describe, expect, it } from "vite-plus/test";

import { EstateMemberRole } from "../records/enums.ts";
import { getRolesWithPermission, hasPermission } from "./permissions.ts";

describe("getRolesWithPermission", () => {
  it("lets both roles see documents and send them", () => {
    expect(getRolesWithPermission("esignature.view")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("esignature.send")).toEqual(["AGENT", "COUNCIL"]);
  });

  it("lets both roles see and tag files and manage them", () => {
    expect(getRolesWithPermission("files.view")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("files.tag")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("files.manage")).toEqual(["AGENT", "COUNCIL"]);
  });

  it("lets both roles put things on the map and keeps importing it to admins", () => {
    expect(getRolesWithPermission("map.annotate")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("map.manage")).toEqual([]);
  });

  it("lets both roles see and change equipment", () => {
    expect(getRolesWithPermission("equipment.view")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("equipment.update")).toEqual(["AGENT", "COUNCIL"]);
  });

  it("lets both roles manage tenders", () => {
    expect(getRolesWithPermission("tenders.manage")).toEqual(["AGENT", "COUNCIL"]);
  });

  it("lets both roles see and change vendors and keeps merging them to admins", () => {
    expect(getRolesWithPermission("vendors.view")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("vendors.update")).toEqual(["AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("vendors.merge")).toEqual([]);
  });

  it("lets both roles read the feed", () => {
    expect(getRolesWithPermission("feed.view")).toEqual(["AGENT", "COUNCIL"]);
  });
});

describe("hasPermission", () => {
  it("keeps estate management and moderation to admins, whatever their role", () => {
    for (const permission of [
      "people.manage",
      "estate.manage",
      "estate.analytics",
      "site.manage",
      "issues.erase",
      "map.manage",
      "vendors.merge",
      "vendors.moderate",
      "feed.moderate",
    ] as const) {
      for (const role of [EstateMemberRole.AGENT, EstateMemberRole.COUNCIL]) {
        expect(hasPermission({ role, isAdmin: true }, permission)).toBe(true);
        expect(hasPermission({ role, isAdmin: false }, permission)).toBe(false);
      }
    }
  });

  it("gives a role this version doesn't know nothing", () => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the database can have one from a newer version
    const role = "TENANT" as EstateMemberRole;

    expect(hasPermission({ role, isAdmin: false }, "files.view")).toBe(false);
  });
});
