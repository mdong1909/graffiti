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
  test("an admin goes between their own settings and the estate's", async ({ page }) => {
    const { owner } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: "/settings" });

    const adminsOnly = page
      .getByText("Only admins can open these, apart from Categories.")
      .filter({ visible: true });
    const teamSwitch = page.getByRole("radio", { name: "Estate", exact: true });

    await expect(teamSwitch).toBeEnabled();
    await expect(adminsOnly).toHaveCount(0);

    // The click may come before the page can answer it.
    await expect(async () => {
      await page
        .getByRole("radiogroup", { name: "Whose settings" })
        .getByText("Estate", { exact: true })
        .click({ timeout: 1000 });
      await expect(page).toHaveURL("/settings/estate", { timeout: 2000 });
    }).toPass();
    await expect(page.getByLabel("Estate name")).toBeVisible();
    await expect(teamSwitch).toBeChecked();
    await expect(adminsOnly).toBeVisible();

    // It stays in view with the list of sections, however far the page is scrolled.
    await page.getByRole("region", { name: "Members" }).scrollIntoViewIfNeeded();
    await expect(teamSwitch).toBeInViewport();

    await page
      .getByRole("radiogroup", { name: "Whose settings" })
      .getByText("You", { exact: true })
      .click();
    await expect(page).toHaveURL("/settings");
    await expect(page.getByRole("region", { name: "Profile" })).toBeVisible();
  });

  test("the list jumps to a section, below the header", async ({ page }) => {
    const { owner } = await seedTeam();

    // Short, so the page scrolls.
    await page.setViewportSize({ width: 1280, height: 720 });

    await apiSignin({ page, email: owner.email, redirectPath: "/settings/estate" });
    await waitForHydration(page, '[data-testid="document-date-format-trigger"]');

    const link = page.locator('a[href="#email"]').first();

    await link.click();
    await expect(page).toHaveURL("/settings/estate#email");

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

    await apiSignin({ page, email: owner.email, redirectPath: "/" });

    const sidebar = page.getByTestId("app-sidebar");

    await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

    await sidebar.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL("/settings");
    await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

    await page.reload();
    await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

    await sidebar.getByRole("link", { name: "Files" }).click();
    await expect(page).toHaveURL("/files");

    await sidebar.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL("/");
  });

  test("the header and sidebar show the tool on its way at once, with no way back while it loads", async ({
    page,
  }) => {
    const { owner } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: "/" });
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");

    const { promise: opened, resolve: openFiles } = Promise.withResolvers<void>();

    await page.route(
      (url) => url.pathname === "/files",
      async (route) => {
        await opened;
        await route.continue();
      },
    );

    const header = page.getByTestId("app-bar");
    const wayBack = header.getByLabel("Back to");

    const sidebar = page.getByTestId("app-sidebar");

    await sidebar.getByRole("link", { name: "Files" }).click();

    await expect(sidebar.locator("a[data-active]")).toHaveText("Files");
    await expect(header.getByRole("link", { name: "Files" })).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(wayBack).toHaveCount(0);

    openFiles();
    await expect(page).toHaveURL("/files");
    await expect(wayBack).toHaveCount(0);

    await page.goto("/settings/estate");
    await expect(header.getByRole("link", { name: "Settings" })).toBeVisible();
    await expect(wayBack).toHaveCount(0);

    await page.goto("/settings/security/sessions");
    await expect(wayBack).toBeVisible();
  });

  test("the header's avatar opens your account, and the menu beside it changes the theme and signs out", async ({
    page,
  }) => {
    const { owner } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: "/" });

    await page.getByRole("link", { name: /^Your account/ }).click();
    await expect(page).toHaveURL("/settings");

    await page.getByRole("button", { name: /^Account menu/ }).click();

    const menu = page.getByRole("menu");

    await expect(menu).toContainText(owner.email);

    const themeSaved = page.waitForResponse("**/api/theme");

    await menu.getByText("Dark", { exact: true }).click({ force: true });
    await themeSaved;
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-mantine-color-scheme", "dark");
    // The button is there before the page can answer it.
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");

    await page.getByRole("button", { name: /^Account menu/ }).click();
    await menu.getByRole("menuitem", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/signin/);
  });

  test("a phone's menu goes to every place, and signs out", async ({ page }) => {
    const { owner } = await seedTeam();

    await page.setViewportSize({ width: 390, height: 844 });
    await apiSignin({ page, email: owner.email, redirectPath: "/" });
    await expect(page.getByRole("button", { name: /^Account menu/ })).toBeHidden();

    const openMenu = page.getByRole("button", { name: "Menu", exact: true });
    const menu = page.getByRole("dialog", { name: "Menu" });

    // The button is there before the page can answer it.
    await expect(async () => {
      await openMenu.click({ timeout: 1000 });
      await expect(menu).toBeVisible({ timeout: 1000 });
    }).toPass();

    await menu.getByRole("link", { name: "Files" }).click();
    await expect(page).toHaveURL("/files");
    await expect(menu).toHaveCount(0);

    await page.goBack();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("region", { name: "Activity" })).toBeVisible();
    await expect(openMenu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toHaveCount(0);

    await openMenu.click();
    await menu.getByRole("button", { name: "Send feedback" }).click();
    await expect(menu).toHaveCount(0);

    const form = page.getByRole("dialog", { name: "Send feedback" });

    await expect(form).toBeVisible();
    await form.getByRole("button", { name: "Close and keep the draft" }).click();

    await openMenu.click();
    await menu.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/signin/);
  });

  test("a phone gets tabs instead of the app sidebar", async ({ page }) => {
    const { owner } = await seedTeam();

    await page.setViewportSize({ width: 390, height: 844 });

    await apiSignin({ page, email: owner.email, redirectPath: "/" });

    await expect(page.getByTestId("app-sidebar")).toBeHidden();

    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Settings" })
      .click();
    await expect(page).toHaveURL("/settings");
  });

  test("a council member who isn't an admin has only their own settings", async ({ page }) => {
    const { team } = await seedTeam();

    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

    await apiSignin({ page, email: member.email, redirectPath: "/settings" });

    await expect(page.getByRole("region", { name: "Profile" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Estate", exact: true })).toHaveCount(0);

    await page.goto("/settings/estate");
    await expect(page).not.toHaveURL(/\/settings/);
  });

  test("someone with no team still has their own settings", async ({ page }) => {
    const { user } = await seedUser();

    await apiSignin({ page, email: user.email, redirectPath: null });

    // Only a member can sign in, so the team goes afterwards.
    await db.delete(teams).where(eq(teams.ownerUserId, user.id));

    await page.goto("/settings");

    await expect(page.getByRole("region", { name: "Security" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Estate", exact: true })).toHaveCount(0);
  });
});

const HEADER_HEIGHT = 52;
