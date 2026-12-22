import { TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { teams } from "@graffiti/db/schema";
import { seedTeam, seedTeamForOwner, seedTeamMember } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test.describe("Unified Settings", () => {
  test("shows the team and account groups for the team owner", async ({ page }) => {
    const { owner, team } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto(`/t/${team.url}/settings`);

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    await expect(sidebar.getByTestId("settings-sidebar-group")).toHaveCount(2);

    await expect(sidebar.getByTestId("settings-team-switcher-trigger")).toContainText(team.name);

    // Assert the visible text so a broken label (blank / [object Object]) would fail here. Test ids are scope-qualified because item keys repeat across groups.
    await expect(sidebar.getByTestId("settings-nav-team-members")).toContainText("Members");
    await expect(sidebar.getByTestId("settings-nav-team-preferences")).toContainText("Preferences");
    await expect(sidebar.getByTestId("settings-nav-account-profile")).toContainText("Profile");
  });

  test("sidebar is flush with the left viewport edge", async ({ page }) => {
    const { owner, team } = await seedTeam();

    // Wide viewport — a centered max-w-screen-xl container would offset the
    // sidebar by (1600 - 1280) / 2 = 160px+, while flush-left is ~16px (the
    // aside's own internal padding).
    await page.setViewportSize({ width: 1600, height: 900 });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto(`/t/${team.url}/settings`);

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    const box = await sidebar.boundingBox();

    expect(box?.x ?? Number.MAX_SAFE_INTEGER).toBeLessThan(100);

    // The app header stretches to the full viewport width on settings pages.
    const headerContainer = page.getByTestId("app-header-container");
    const headerBox = await headerContainer.boundingBox();

    expect(headerBox?.x ?? Number.MAX_SAFE_INTEGER).toBeLessThan(50);
    expect((headerBox?.x ?? 0) + (headerBox?.width ?? 0)).toBeGreaterThan(1550);

    // Outside of settings the header keeps its centered max-w-screen-xl container.
    await page.goto(`/t/${team.url}/documents`);
    await expect(headerContainer).toBeVisible();

    const centeredHeaderBox = await headerContainer.boundingBox();

    expect(centeredHeaderBox?.x ?? 0).toBeGreaterThan(100);
  });

  test("content is centered within the pane beside the sidebar", async ({ page }) => {
    const { owner, team } = await seedTeam();

    await page.setViewportSize({ width: 1600, height: 900 });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto(`/t/${team.url}/settings`);

    const content = page.getByTestId("settings-content");
    await expect(content).toBeVisible();

    const contentBox = await content.boundingBox();

    // The pane spans from the sidebar's right edge (fixed 256px aside) to the
    // viewport edge. The content container should be centered within it.
    const paneCenter = (256 + 1600) / 2;
    const contentCenter = (contentBox?.x ?? 0) + (contentBox?.width ?? 0) / 2;

    expect(Math.abs(contentCenter - paneCenter)).toBeLessThan(24);
  });

  test("keeps current section when switching teams", async ({ page }) => {
    const { owner, team: team1 } = await seedTeam();
    const { url: team2Url } = await seedTeamForOwner({ ownerUserId: owner.id, name: "Team Two" });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto(`/t/${team1.url}/settings/members`);

    // Scope to the desktop sidebar — the mobile sidebar also renders the
    // same testid.
    const sidebar = page.getByTestId("unified-settings-sidebar");
    await sidebar.getByTestId("settings-team-switcher-trigger").click();

    // The popover content matches the trigger width.
    const triggerBox = await sidebar.getByTestId("settings-team-switcher-trigger").boundingBox();
    const contentBox = await page.getByTestId("settings-team-switcher-content").boundingBox();

    expect(Math.abs((contentBox?.width ?? 0) - (triggerBox?.width ?? -1))).toBeLessThan(2);

    await page.getByTestId(`settings-team-switcher-item-${team2Url}`).click();

    await page.waitForURL(`/t/${team2Url}/settings/members`);
    await expect(page).toHaveURL(`/t/${team2Url}/settings/members`);
  });

  test("account settings keep the team the user was working in", async ({ page }) => {
    const { team: otherTeam } = await seedTeam();

    // `seedTeamMember` also gives the user a team of their own, so they have two to switch between.
    const user = await seedTeamMember({ teamId: otherTeam.id, role: TeamMemberRole.MANAGER });

    const ownedTeam = assertFound(
      await db.query.teams.findFirst({
        where: eq(teams.ownerUserId, user.id),
      }),
      "team",
    );

    // Both are seeded as "Personal Team", so rename them to tell the switcher apart.
    await db
      .update(teams)
      .set({
        name: "Team I Own",
      })
      .where(eq(teams.id, ownedTeam.id));
    await db
      .update(teams)
      .set({
        name: "Team I Manage",
      })
      .where(eq(teams.id, otherTeam.id));

    await apiSignin({ page, email: user.email });

    const sidebar = page.getByTestId("unified-settings-sidebar");
    const teamTrigger = sidebar.getByTestId("settings-team-switcher-trigger");

    // The teams come back unordered, so which one account scope falls back to isn't fixed. Read it
    // cold, then work in the *other* one — otherwise the test can pass just because the fallback
    // already happened to be the right team.
    await page.goto("/settings/profile");

    const fallbackIsOwned = ((await teamTrigger.textContent()) ?? "").includes("Team I Own");

    const target = fallbackIsOwned
      ? { name: "Team I Manage", teamUrl: otherTeam.url }
      : { name: "Team I Own", teamUrl: ownedTeam.url };

    await page.goto(`/t/${target.teamUrl}/settings/general`);
    await expect(teamTrigger).toContainText(target.name);

    // Account scope has no team in the URL, so it must not silently jump back to whichever team
    // happens to be first.
    await sidebar.getByTestId("settings-nav-account-profile").click();
    await page.waitForURL("/settings/profile");
    await expect(page.getByTestId("settings-scope-breadcrumb-chip")).toContainText(
      "Account Settings",
    );

    await expect(teamTrigger).toContainText(target.name);
  });

  test("account settings render inside the unified layout", async ({ page }) => {
    const { owner } = await seedTeam();

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto("/settings/profile");

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    // The team group renders via the manageable-team fallback, and the Account group is always
    // present.
    await expect(sidebar.getByTestId("settings-sidebar-group")).toHaveCount(2);

    await expect(page.getByTestId("settings-scope-breadcrumb-chip")).toContainText(
      "Account Settings",
    );
  });

  test("personal team can save email preferences", async ({ page }) => {
    const { user, team } = await seedUser({ isPersonalTeam: true });

    await apiSignin({ page, email: user.email, redirectPath: null });
    await page.goto(`/t/${team.url}/settings/email`);

    // The sender-details field is hidden for personal teams and its unchanged value is echoed
    // back on submit — the server must accept it rather than rejecting the whole update.
    await page.getByPlaceholder("noreply@example.com").fill("replies@example.com");

    await page.getByRole("button", { name: /save changes/i }).click();

    await expect(
      page.getByRole("status").getByText("Your email preferences have been updated"),
    ).toBeVisible({
      timeout: 15_000,
    });
  });

  test("content pane scrolls back to top when navigating between sections", async ({ page }) => {
    const { owner, team } = await seedTeam();

    // Short (but still md+) viewport so the document preferences page overflows
    // the internally-scrolling content pane.
    await page.setViewportSize({ width: 1280, height: 720 });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto(`/t/${team.url}/settings/document`);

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
      .locator(`a[href="/t/${team.url}/settings/members"]`)
      .click();
    await expect(page).toHaveURL(`/t/${team.url}/settings/members`);

    await expect.poll(async () => await contentPane.evaluate((el) => el.scrollTop)).toBe(0);
  });

  test("deleted personal-layout URL returns 404", async ({ page }) => {
    const { user } = await seedUser();

    await apiSignin({ page, email: user.email });
    const response = await page.goto("/settings/document");

    expect(response?.status()).toBe(404);
  });

  test("team member without manage permission is rejected from team settings", async ({ page }) => {
    const { team } = await seedTeam();

    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

    await apiSignin({ page, email: member.email, redirectPath: null });
    await page.goto(`/t/${team.url}/settings/general`);

    // The team settings loader redirects out of the settings tree on a full page load.
    await expect(page).not.toHaveURL(/\/settings\//);
    await expect(page.getByTestId("unified-settings-sidebar")).toHaveCount(0);
  });

  test("user with no teams only sees account settings", async ({ page }) => {
    const { user } = await seedUser();

    // Every seeded user owns a team. Removing it leaves the user with no team at all.
    await db.delete(teams).where(eq(teams.ownerUserId, user.id));

    await apiSignin({ page, email: user.email, redirectPath: null });
    await page.goto("/settings/profile");

    const sidebar = page.getByTestId("unified-settings-sidebar");
    await expect(sidebar).toBeVisible();

    await expect(sidebar.getByTestId("settings-sidebar-group")).toHaveCount(1);
    await expect(sidebar.getByTestId("settings-nav-account-profile")).toBeVisible();
    await expect(sidebar.getByTestId("settings-nav-account-security")).toBeVisible();

    await expect(sidebar.getByTestId("settings-team-switcher-trigger")).toHaveCount(0);
  });
});
