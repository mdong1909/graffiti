import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getLandingPath } from "./landing-path";

describe("getLandingPath", () => {
  it("opens the first tool every role may see", () => {
    for (const role of [TeamMemberRole.ADMIN, TeamMemberRole.AGENT, TeamMemberRole.COUNCIL]) {
      expect(getLandingPath(role)).toBe("/esignature");
    }
  });

  it("sends someone with no membership to their invitations", () => {
    expect(getLandingPath(null)).toBe("/settings/teams");
  });
});
