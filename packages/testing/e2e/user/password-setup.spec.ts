import { seedUser } from "@db/seed/users";

import { apiSignin, removeUserPassword } from "../fixtures/authentication";
import { getDevInboxLink } from "../fixtures/dev-inbox";
import { expect, test } from "../fixtures/test";

const SEEDED_PASSWORD = "password";

test("[USER]: passwordless user can request a setup link from security settings", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    password: SEEDED_PASSWORD,
    redirectPath: "/settings",
  });

  await removeUserPassword(user.id);

  await page.goto("/settings");

  await expect(page.getByText("Not set")).toBeVisible();
  await expect(page.getByRole("button", { name: "Change password" })).toHaveCount(0);
  await expect(page.getByLabel("Current password")).not.toBeVisible();
  await expect(page.getByLabel("New password")).not.toBeVisible();

  // Clicking before hydration is a no-op, so retry until the sent state appears.
  await expect(async () => {
    await page.getByRole("button", { name: "Send setup link" }).click();
    await expect(page.getByRole("button", { name: "Link sent" })).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });

  expect(await getPasswordSetupLink(user.email)).toContain("/reset-password/");
});

const getPasswordSetupLink = async (email: string) =>
  await getDevInboxLink({
    to: email,
    subject: "Forgot Password?",
    pathIncludes: "/reset-password/",
  });
