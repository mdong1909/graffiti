import { db } from "@db/client";
import { teams } from "@db/schema/index";
import { seedTeam, seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test.describe("Unified Settings", () => {
  test("shows the team and account groups for the team owner", async ({ page }) => {
    const { owner, team } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto("/settings/general");

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    await expect(sidebar.getByTestId("settings-sidebar-group")).toHaveCount(2);

    await expect(page.getByTestId("settings-scope-breadcrumb")).toContainText(team.name);

    // Assert the visible text so a broken label (blank / [object Object]) would fail here. Test ids are scope-qualified because item keys repeat across groups.
    await expect(sidebar.getByTestId("settings-nav-team-members")).toContainText("Members");
    await expect(sidebar.getByTestId("settings-nav-team-preferences")).toContainText("Preferences");
    await expect(sidebar.getByTestId("settings-nav-account-profile")).toContainText("Profile");
  });

  test("sidebar sits right beside the app's own", async ({ page }) => {
    const { owner } = await seedTeam();

    // Wide viewport, where a centered 1280px container would leave a gap before it.
    await page.setViewportSize({ width: 1600, height: 900 });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto("/settings/general");

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    const box = await sidebar.boundingBox();
    const appSidebarBox = await page.getByTestId("app-sidebar").boundingBox();

    expect(appSidebarBox?.x).toBe(0);
    expect(Math.abs((box?.x ?? 0) - (appSidebarBox?.width ?? 0))).toBeLessThan(2);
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
    await expect(page).toHaveURL("/settings/profile");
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
    await expect(page).toHaveURL("/settings/profile");
  });

  test("content is centered within the pane beside the sidebar", async ({ page }) => {
    const { owner } = await seedTeam();

    await page.setViewportSize({ width: 1600, height: 900 });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto("/settings/general");

    const content = page.getByTestId("settings-content");
    await expect(content).toBeVisible();

    const contentBox = await content.boundingBox();

    // The pane spans from the right edge of both sidebars (the app's, then settings' fixed 256px)
    // to the viewport edge. The content container should be centered within it.
    const appSidebarBox = await page.getByTestId("app-sidebar").boundingBox();
    const paneCenter = ((appSidebarBox?.width ?? 0) + 256 + 1600) / 2;
    const contentCenter = (contentBox?.x ?? 0) + (contentBox?.width ?? 0) / 2;

    expect(Math.abs(contentCenter - paneCenter)).toBeLessThan(24);
  });

  test("account settings render inside the unified layout", async ({ page }) => {
    const { owner } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto("/settings/profile");

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    // The team group shows beside the account's own pages too.
    await expect(sidebar.getByTestId("settings-sidebar-group")).toHaveCount(2);

    await expect(page.getByTestId("settings-scope-breadcrumb-chip")).toContainText(
      "Account Settings",
    );
  });

  test("content pane scrolls back to top when navigating between sections", async ({ page }) => {
    const { owner } = await seedTeam();

    // Short (but still md+) viewport so the document preferences page overflows
    // the internally-scrolling content pane.
    await page.setViewportSize({ width: 1280, height: 720 });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto("/settings/document");

    // Wait for the preferences form itself — the pane only overflows once the
    // form has loaded (the query-loading spinner is shorter than the pane).
    await expect(page.getByTestId("document-date-format-trigger")).toBeVisible();

    // The content pane is the <main> wrapping the content container.
    const contentPane = page.getByTestId("settings-content").locator("..");

    // Scroll the pane down (the document preferences page overflows it).
    await contentPane.evaluate((el) => el.scrollTo(0, el.scrollHeight));

    const scrolledOffset = await contentPane.evaluate((el) => el.scrollTop);
    expect(scrolledOffset).toBeGreaterThan(0);

    // Navigate to another section via the sidebar (the members testid exists in
    // both scope groups, so target the team group's link by href).
    await page
      .getByTestId("unified-settings-sidebar")
      .locator(`a[href="/settings/members"]`)
      .click();
    await expect(page).toHaveURL("/settings/members");

    await expect.poll(async () => await contentPane.evaluate((el) => el.scrollTop)).toBe(0);
  });

  test("team member without manage permission is rejected from team settings", async ({ page }) => {
    const { team } = await seedTeam();

    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

    await apiSignin({ page, email: member.email, redirectPath: null });
    await page.goto("/settings/general");

    // The team settings loader redirects out of the settings tree on a full page load.
    await expect(page).not.toHaveURL(/\/settings\//);
    await expect(page.getByTestId("unified-settings-sidebar")).toHaveCount(0);
  });

  test("user with no teams only sees account settings", async ({ page }) => {
    const { user } = await seedUser();

    await apiSignin({ page, email: user.email, redirectPath: null });

    // Only a member can sign in, so the team goes afterwards.
    await db.delete(teams).where(eq(teams.ownerUserId, user.id));

    await page.goto("/settings/profile");

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    await expect(sidebar.getByTestId("settings-sidebar-group")).toHaveCount(1);
    await expect(sidebar.getByTestId("settings-nav-account-profile")).toBeVisible();
    await expect(sidebar.getByTestId("settings-nav-account-security")).toBeVisible();
  });
});
