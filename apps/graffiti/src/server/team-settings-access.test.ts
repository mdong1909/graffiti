import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { resolveTeamSettingsAccess } from "./team-settings-access";

const buildTeam = (currentTeamRole: TeamMemberRole) => {
  return { id: 1, url: "acme", currentTeamRole };
};

describe("resolveTeamSettingsAccess", () => {
  it("allows an admin", async () => {
    const access = await resolveTeamSettingsAccess({
      userId: 1,
      teamUrl: "acme",
      findTeam: async () => buildTeam(TeamMemberRole.ADMIN),
    });

    expect(access.isAllowed).toBe(true);
  });

  it("denies an agent", async () => {
    const access = await resolveTeamSettingsAccess({
      userId: 1,
      teamUrl: "acme",
      findTeam: async () => buildTeam(TeamMemberRole.AGENT),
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
