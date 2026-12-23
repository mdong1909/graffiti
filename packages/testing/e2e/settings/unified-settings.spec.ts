import { db } from "@db/client";
import { teams } from "@db/schema/index";
import { seedTeam, seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test.describe("Settings", () => {
  test("an admin goes between their own settings and the team's", async ({ page }) => {
    const { owner } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: "/settings" });

    await page.getByRole("link", { name: "Team settings" }).click();
    await expect(page).toHaveURL("/settings/team");
    await expect(page.getByLabel("Team name")).toBeVisible();

    await page.getByRole("link", { name: "Your settings" }).click();
    await expect(page).toHaveURL("/settings");
    await expect(page.getByRole("region", { name: "Profile" })).toBeVisible();
  });

  test("the list jumps to a section, below the header", async ({ page }) => {
    const { owner } = await seedTeam();

    // Short, so the page scrolls.
    await page.setViewportSize({ width: 1280, height: 720 });

    await apiSignin({ page, email: owner.email, redirectPath: "/settings/team" });
    await waitForHydration(page, '[data-testid="document-date-format-trigger"]');

    const link = page.locator('a[href="#email"]').first();

    await link.click();
    await expect(page).toHaveURL("/settings/team#email");

    const heading = page.getByRole("region", { name: "Email", exact: true });

    await expect
      .poll(async () => (await heading.boundingBox())?.y ?? 0)
      .toBeGreaterThanOrEqual(HEADER_HEIGHT);
    await expect(heading).toBeInViewport();

    // The list stays beside the section, clear of the header too.
    expect((await link.boundingBox())?.y).toBeGreaterThanOrEqual(HEADER_HEIGHT);
  });

  test("the app sidebar opens tools and settings, and stays collapsed once collapsed", async ({
    page,
  }) => {
    const { owner } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: "/esignature" });

    const sidebar = page.getByTestId("app-sidebar");

    await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

    await sidebar.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL("/settings");
    await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

    await page.reload();
    await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

    await sidebar.getByRole("link", { name: "eSignature" }).click();
    await expect(page).toHaveURL("/esignature");
  });

  test("a phone gets tabs instead of the app sidebar", async ({ page }) => {
    const { owner } = await seedTeam();

    await page.setViewportSize({ width: 390, height: 844 });

    await apiSignin({ page, email: owner.email, redirectPath: "/esignature" });

    await expect(page.getByTestId("app-sidebar")).toBeHidden();

    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Settings" })
      .click();
    await expect(page).toHaveURL("/settings");
  });

  test("a member who can't manage the team has only their own settings", async ({ page }) => {
    const { team } = await seedTeam();

    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

    await apiSignin({ page, email: member.email, redirectPath: "/settings" });

    await expect(page.getByRole("region", { name: "Profile" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Team settings" })).toHaveCount(0);

    await page.goto("/settings/team");
    await expect(page).not.toHaveURL(/\/settings/);
  });

  test("someone with no team still has their own settings", async ({ page }) => {
    const { user } = await seedUser();

    await apiSignin({ page, email: user.email, redirectPath: null });

    // Only a member can sign in, so the team goes afterwards.
    await db.delete(teams).where(eq(teams.ownerUserId, user.id));

    await page.goto("/settings");

    await expect(page.getByRole("region", { name: "Security" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Team settings" })).toHaveCount(0);
  });
});

const HEADER_HEIGHT = 52;
