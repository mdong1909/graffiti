import { describe, expect, it } from "vite-plus/test";

import { assertTeamSsoEmailAllowed } from "./team-sso";

describe("assertTeamSsoEmailAllowed", () => {
  it("refuses the shared callback, which does not name the provider in its path", async () => {
    await expect(
      assertTeamSsoEmailAllowed({ path: "/sso/callback", params: {} }, "person@example.com"),
    ).rejects.toMatchObject({
      body: {
        code: "SSO_CALLBACK_NOT_ALLOWED",
      },
    });
  });
});
