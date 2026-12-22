import { seedUser } from "@graffiti/db/seed/users";
import { expect, test } from "../fixtures/test";

import { apiSignin } from "../fixtures/authentication";

test.describe.configure({ mode: "parallel" });

test("[SECTIONS]: a signed-out visitor to a guarded page is sent to sign in", async ({ page }) => {
  for (const path of [
    "/settings/profile",
    "/admin/users",
    "/t/some-team/documents",
    "/t/some-team/settings/general",
  ]) {
    await page.goto(path);

    await expect(page).toHaveURL(/\/signin/);
  }
});

test("[SECTIONS]: the team sign-in page stays open to a signed-out visitor", async ({ page }) => {
  await page.goto("/t/some-team/signin");

  await expect(page).toHaveURL(/\/t\/some-team\/signin/);
});

test("[SECTIONS]: an ordinary user is turned away from the admin section", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  await page.goto("/admin/users");

  await expect(page).not.toHaveURL(/\/admin/);
});

test("[SECTIONS]: an admin reaches the admin section", async ({ page }) => {
  const { user } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: user.email, redirectPath: null });

  await page.goto("/admin/users");

  await expect(page).toHaveURL(/\/admin\/users/);
});
