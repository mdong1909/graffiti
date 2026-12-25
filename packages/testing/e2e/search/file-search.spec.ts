import { seedPendingDocument } from "@db/seed/documents";
import { seedFile } from "@db/seed/files";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { nanoid } from "nanoid";

import { apiSignin } from "../fixtures/authentication";
import { findFilePath } from "../fixtures/file-paths";
import { waitForHydration } from "../fixtures/hydration";
import { openSearch } from "../fixtures/search";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[SEARCH]: Enter opens the file it found, and finds it again once it's closed", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  // An admin's search finds every estate's contracts, so another test's must not match.
  const name = `Lift ${nanoid()}`;

  await seedFile({ teamId: team.id, name, vendor: "Up Example" });
  await seedFile({ teamId: team.id, name: "Garden contract", vendor: "Leafy Example" });
  await apiSignin({ page, email: user.email, redirectPath: "/settings" });

  const panel = page.getByRole("dialog", { name });

  await (await openSearch(page)).fill("up example ongoing");
  await expect(page.getByRole("option", { name })).toBeVisible();
  await expect(page.getByRole("option", { name: "Garden contract" })).toHaveCount(0);
  await page.keyboard.press("Enter");

  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);

  await (await openSearch(page)).fill(name);
  await page.getByRole("option", { name }).click();
  await expect(panel).toBeVisible();
});

test("[SEARCH]: a council member finds a contract by who has to sign it, and nothing for admins", async ({
  page,
}) => {
  const { user: owner, team } = await seedUser();
  const { user: signer } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
  const document = await seedPendingDocument(owner, team.id, [signer]);

  const adminRequests: Array<string> = [];

  page.on("request", (request) => {
    if (request.url().includes("/api/admin/search")) {
      adminRequests.push(request.url());
    }
  });

  await apiSignin({ page, email: council.email, redirectPath: "/" });
  await (await openSearch(page)).fill(signer.email);
  await page.getByRole("option", { name: document.title }).click();

  await page.waitForURL(await findFilePath(document.id));
  expect(adminRequests).toHaveLength(0);
});

test("[SEARCH]: the shortcut puts the cursor in the box, and a phone opens the box over the header and keeps the page shortcuts", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/feed" });
  await waitForHydration(page, 'input[aria-label="Search"]');

  const search = page.getByRole("combobox", { name: "Search", exact: true });
  const openButton = page.getByRole("button", { name: "Search", exact: true });

  await page.keyboard.press("ControlOrMeta+K");
  await expect(search).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(search).toHaveCount(0);

  // The phone's bar mounts its own shortcuts, a moment after the resize.
  await expect(async () => {
    await page.keyboard.press("n+d");
    await expect(page).toHaveURL("/", { timeout: 1000 });
  }).toPass();

  await openButton.click();
  await expect(search).toBeFocused();
  await search.fill("profile");
  await page.getByRole("option", { name: "Profile" }).click();
  await page.waitForURL("/settings");
  await expect(openButton).toBeVisible();
});

test("[SEARCH]: changes the theme", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });
  await (await openSearch(page)).fill("dark");
  await page.getByRole("option", { name: "Dark theme" }).click();

  await expect(page.locator("html")).toHaveAttribute("data-mantine-color-scheme", "dark");
});
