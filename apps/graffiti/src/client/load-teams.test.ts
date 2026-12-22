import { describe, expect, it } from "vite-plus/test";

import { parseTeamsSession } from "./load-teams";

describe("parseTeamsSession", () => {
  it("turns the team dates back into dates and keeps the rest", () => {
    const [team] = parseTeamsSession(
      JSON.stringify([
        {
          id: 7,
          type: "TEAM",
          name: "Sales",
          url: "sales",
          avatarImageId: null,
          ownerUserId: 1,
          currentTeamRole: "MEMBER",
          createdAt: "2026-01-02T03:04:05.000Z",
          updatedAt: "2026-02-03T04:05:06.000Z",
          teamEmail: null,
          teamClaim: {
            id: "claim_1",
            originalSubscriptionClaimId: null,
            memberCount: 2,
            recipientCount: 3,
            envelopeItemCount: 6,
            envelopeContentCount: 4,
            envelopeContentImageCount: 5,
            flags: {},
          },
          preferences: {
            aiFeaturesEnabled: false,
          },
        },
      ]),
    );

    expect(team?.createdAt).toEqual(new Date("2026-01-02T03:04:05.000Z"));
    expect(team?.updatedAt).toEqual(new Date("2026-02-03T04:05:06.000Z"));
    expect(team?.teamClaim.memberCount).toBe(2);
    expect(team?.url).toBe("sales");
  });

  it("refuses text that is not the session shape", () => {
    expect(() => parseTeamsSession(JSON.stringify([{ id: 7 }]))).toThrow();
  });
});
