import { describe, expect, it } from "vite-plus/test";

import { parseTeamsSession } from "./load-teams";

describe("parseTeamsSession", () => {
  it("turns the team dates back into dates and keeps the rest", () => {
    const [team] = parseTeamsSession(
      JSON.stringify([
        {
          id: 7,
          name: "Sales",
          url: "sales",
          avatarImageId: null,
          ownerUserId: 1,
          currentTeamRole: "COUNCIL",
          createdAt: "2026-01-02T03:04:05.000Z",
          updatedAt: "2026-02-03T04:05:06.000Z",
          teamEmail: null,
          preferences: {
            aiFeaturesEnabled: false,
          },
        },
      ]),
    );

    expect(team?.createdAt).toEqual(new Date("2026-01-02T03:04:05.000Z"));
    expect(team?.updatedAt).toEqual(new Date("2026-02-03T04:05:06.000Z"));
    expect(team?.url).toBe("sales");
  });

  it("refuses text that is not the session shape", () => {
    expect(() => parseTeamsSession(JSON.stringify([{ id: 7 }]))).toThrow();
  });
});
