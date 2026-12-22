import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: update team", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/settings/general",
  });

  const updatedName = `Estate ${Date.now()}`;

  await page.getByLabel("Team Name*").fill(updatedName);
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByText("Your team has been successfully updated.")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Team Name*")).toHaveValue(updatedName);
});
