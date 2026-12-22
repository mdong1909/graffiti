import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { resolveTeamSettingsAccess } from "./team-settings-access";

const buildTeam = (currentTeamRole: TeamMemberRole) => {
  return { id: 1, url: "acme", currentTeamRole };
};

describe("resolveTeamSettingsAccess", () => {
  it("allows a team manager", async () => {
    const access = await resolveTeamSettingsAccess({
      userId: 1,
      teamUrl: "acme",
      findTeam: async () => buildTeam(TeamMemberRole.MANAGER),
    });

    expect(access.isAllowed).toBe(true);
  });

  it("denies a plain team member", async () => {
    const access = await resolveTeamSettingsAccess({
      userId: 1,
      teamUrl: "acme",
      findTeam: async () => buildTeam(TeamMemberRole.MEMBER),
    });

    expect(access).toEqual({ isAllowed: false });
  });

  it("denies a team the user cannot see", async () => {
    const access = await resolveTeamSettingsAccess({
      userId: 1,
      teamUrl: "someone-elses",
      findTeam: async () => {
        throw new Error("Team not found");
      },
    });

    expect(access).toEqual({ isAllowed: false });
  });
});
