import { describe, expect, it } from "vite-plus/test";

import { getTeamIdFromSsoProviderId, teamSsoProviderId } from "./team-authentication-portal.ts";

describe("getTeamIdFromSsoProviderId", () => {
  it("reads back the team id a provider was saved under", () => {
    expect(getTeamIdFromSsoProviderId(teamSsoProviderId(42))).toBe(42);
  });

  it("returns null for a provider that is not a team portal", () => {
    expect(getTeamIdFromSsoProviderId("team-42-extra")).toBeNull();
    expect(getTeamIdFromSsoProviderId("google")).toBeNull();
  });
});
