import { seedNonAdmin } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[SECTIONS]: a signed-out visitor to a guarded page is sent to sign in", async ({ page }) => {
  for (const path of ["/settings", "/", "/files/file_1/edit", "/settings/team"]) {
    await page.goto(path);

    await expect(page).toHaveURL(/\/signin/);
  }
});

test("[SECTIONS]: an agent is turned away from the team's settings", async ({ page }) => {
  const { user } = await seedNonAdmin();

  await apiSignin({ page, email: user.email, redirectPath: null });

  for (const path of ["/settings/team", "/admin/users"]) {
    await page.goto(path);

    await expect(page).not.toHaveURL(/\/(settings|admin)/);
  }
});

test("[SECTIONS]: an old admin link opens the team's settings, at its people for theirs", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  await page.goto("/admin/stats");
  await expect(page).toHaveURL("/settings/team");

  await page.goto("/admin/users/12");
  await expect(page).toHaveURL("/settings/team#members");
  await expect(page.getByRole("region", { name: "Members" })).toBeInViewport();
});

test("[SECTIONS]: a settings page's old address opens its section", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  for (const [from, to] of [
    ["/settings/security", "/settings#security"],
    ["/settings/members", "/settings/team#members"],
  ]) {
    await page.goto(from);

    await expect(page).toHaveURL(to);
  }

  await expect(page.getByRole("region", { name: "Members" })).toBeInViewport();
});
