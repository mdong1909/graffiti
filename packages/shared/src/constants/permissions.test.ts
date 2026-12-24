import { describe, expect, it } from "vite-plus/test";

import { TeamMemberRole } from "../records/enums.ts";
import { getRolesWithPermission, hasPermission } from "./permissions.ts";

describe("getRolesWithPermission", () => {
  it("lets every role see documents and only admins and agents send them", () => {
    expect(getRolesWithPermission("esignature.view")).toEqual(["ADMIN", "AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("esignature.send")).toEqual(["ADMIN", "AGENT"]);
  });

  it("lets every role see and tag files and only admins and agents manage them", () => {
    expect(getRolesWithPermission("files.view")).toEqual(["ADMIN", "AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("files.tag")).toEqual(["ADMIN", "AGENT", "COUNCIL"]);
    expect(getRolesWithPermission("files.manage")).toEqual(["ADMIN", "AGENT"]);
  });

  it("lets every role read the feed", () => {
    expect(getRolesWithPermission("feed.view")).toEqual(["ADMIN", "AGENT", "COUNCIL"]);
  });

  it("keeps people, settings, analytics and the admin pages to admins", () => {
    expect(getRolesWithPermission("people.manage")).toEqual(["ADMIN"]);
    expect(getRolesWithPermission("estate.manage")).toEqual(["ADMIN"]);
    expect(getRolesWithPermission("estate.analytics")).toEqual(["ADMIN"]);
    expect(getRolesWithPermission("site.manage")).toEqual(["ADMIN"]);
  });
});

describe("hasPermission", () => {
  it("answers for one role", () => {
    expect(hasPermission(TeamMemberRole.AGENT, "esignature.send")).toBe(true);
    expect(hasPermission(TeamMemberRole.COUNCIL, "esignature.send")).toBe(false);
  });
});
