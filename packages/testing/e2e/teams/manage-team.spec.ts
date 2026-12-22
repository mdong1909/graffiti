import { seedUser } from "@db/seed/users";

import { getAppUrl } from "../fixtures/app-url";
import { apiSignin } from "../fixtures/authentication";
import { test } from "../fixtures/test";

test("[TEAMS]: update team", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings`,
  });

  const updatedTeamId = `team-${Date.now()}`;

  // Update team.
  await page.getByLabel("Team Name*").click();
  await page.getByLabel("Team Name*").clear();
  await page.getByLabel("Team Name*").fill(updatedTeamId);
  await page.getByLabel("Team URL*").click();
  await page.getByLabel("Team URL*").clear();
  await page.getByLabel("Team URL*").fill(updatedTeamId);

  await page.getByRole("button", { name: "Save changes" }).click();

  // Check we have been redirected to the new team URL and the name is updated.
  // The team settings index redirects to the explicit General route.
  await page.waitForURL(`${getAppUrl()}/t/${updatedTeamId}/settings/general`);
});
