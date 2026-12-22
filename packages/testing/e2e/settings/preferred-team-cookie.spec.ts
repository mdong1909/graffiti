import { seedTeam, seedTeamMembers } from "@db/seed/teams";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../fixtures/authentication";
import type { Page } from "../fixtures/test";
import { expect, test } from "../fixtures/test";

test.describe("Preferred team cookie", () => {
  test("switching team in the settings switcher records that team", async ({ page }) => {
    const { owner, teamA, teamB } = await seedTwoTeams();

    await apiSignin({ page, email: owner.email, redirectPath: null });

    await page.goto(`/t/${teamA.url}/settings/general`);
    expect(await readPreferredTeamUrl(page)).toBe(teamA.url);

    await switchTeamInSettings(page, teamB.url);

    // Recorded by the settings layout, which posts asynchronously rather than blocking the
    // navigation, so the swap lands shortly after the URL changes.
    await expect.poll(() => readPreferredTeamUrl(page)).toBe(teamB.url);
  });

  test("app root redirects into the team last selected in settings", async ({ page }) => {
    const { owner, teamA, teamB } = await seedTwoTeams();

    await apiSignin({ page, email: owner.email, redirectPath: null });

    await page.goto(`/t/${teamA.url}/settings/general`);
    await switchTeamInSettings(page, teamB.url);

    await expect.poll(() => readPreferredTeamUrl(page)).toBe(teamB.url);

    await page.goto("/");
    await expect(page).toHaveURL(`/t/${teamB.url}/documents`);
  });

  test("opening another team settings page records the newly selected team", async ({ page }) => {
    const { owner, teamA, teamB } = await seedTwoTeams();

    await apiSignin({ page, email: owner.email, redirectPath: null });

    await page.goto(`/t/${teamB.url}/settings/general`);
    expect(await readPreferredTeamUrl(page)).toBe(teamB.url);

    await page.goto(`/t/${teamA.url}/settings/general`);
    expect(await readPreferredTeamUrl(page)).toBe(teamA.url);

    await page.goto("/");
    await expect(page).toHaveURL(`/t/${teamA.url}/documents`);
  });
});

const readPreferredTeamUrl = async (page: Page) => {
  const cookies = await page.context().cookies();

  return cookies.find((cookie) => cookie.name === "preferred-team-url")?.value ?? null;
};

/**
 * Two teams the signed-in user administers.
 */
const seedTwoTeams = async () => {
  const { owner, team: teamA } = await seedTeam();
  const { team: teamB } = await seedTeam();

  await seedTeamMembers({
    teamId: teamB.id,
    members: [
      {
        email: owner.email,
        role: TeamMemberRole.ADMIN,
      },
    ],
  });

  return { owner, teamA, teamB };
};

const switchTeamInSettings = async (page: Page, teamUrl: string) => {
  const sidebar = page.getByTestId("unified-settings-sidebar");

  await sidebar.getByTestId("settings-team-switcher-trigger").click();
  await page.getByTestId(`settings-team-switcher-item-${teamUrl}`).click();
  await page.waitForURL(`/t/${teamUrl}/settings/general`);
};
