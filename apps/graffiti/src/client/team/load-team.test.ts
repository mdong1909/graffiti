import { describe, expect, it } from "vite-plus/test";

import { parseTeamSession } from "./load-team";

describe("parseTeamSession", () => {
  it("turns the team's dates back into dates and keeps the rest", () => {
    const team = parseTeamSession(
      JSON.stringify({
        id: 7,
        name: "Sales",
        avatarImageId: null,
        ownerUserId: 1,
        currentTeamRole: "COUNCIL",
        createdAt: "2026-01-02T03:04:05.000Z",
        updatedAt: "2026-02-03T04:05:06.000Z",
        teamEmail: null,
        preferences: {
          aiFeaturesEnabled: false,
        },
      }),
    );

    expect(team.createdAt).toEqual(new Date("2026-01-02T03:04:05.000Z"));
    expect(team.updatedAt).toEqual(new Date("2026-02-03T04:05:06.000Z"));
    expect(team.name).toBe("Sales");
  });

  it("refuses text that is not the session shape", () => {
    expect(() => parseTeamSession(JSON.stringify({ id: 7 }))).toThrow();
  });
});
