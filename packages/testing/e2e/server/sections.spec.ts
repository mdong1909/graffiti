import { seedNonAdmin } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[SECTIONS]: a signed-out visitor to a guarded page is sent to sign in", async ({ page }) => {
  for (const path of ["/settings", "/", "/files/file_1/edit", "/settings/estate"]) {
    await page.goto(path);

    await expect(page).toHaveURL(/\/signin/);
  }
});

test("[SECTIONS]: an agent gets only the categories of the estate's settings", async ({ page }) => {
  const { user } = await seedNonAdmin();

  await apiSignin({ page, email: user.email, redirectPath: null });

  for (const path of ["/settings/estate", "/admin/users"]) {
    await page.goto(path);

    await expect(page.getByRole("region", { name: "Categories" })).toBeVisible();
    await expect(page.getByRole("region")).toHaveCount(1);
  }
});

test("[SECTIONS]: an old admin link opens the team's settings, at its people for theirs", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  await page.goto("/admin/stats");
  await expect(page).toHaveURL("/settings/estate");

  await page.goto("/admin/users/12");
  await expect(page).toHaveURL("/settings/estate#members");
  await expect(page.getByRole("region", { name: "Members" })).toBeInViewport();
});
