import { seedUser } from "@graffiti/db/seed/users";

import {
  apiEnableTwoFactor,
  apiSignin,
  getCurrentTotpCode,
  getUserPasswordHash,
  WEBAPP_ORIGIN_HEADERS,
} from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel", timeout: 60_000 });

test("[USER] password update requires a 2FA code when 2FA is enabled", async ({ page }) => {
  const oldPassword = "password";
  const newPassword = "Test123!";

  const { user } = await seedUser({ password: oldPassword });

  // Sign in before enabling 2FA, since apiSignin does not send a code.
  await apiSignin({
    page,
    email: user.email,
    password: oldPassword,
    redirectPath: "/settings/profile",
  });

  const { secret } = await apiEnableTwoFactor({ page, password: oldPassword });

  const passwordHashBefore = await getUserPasswordHash(user.id);

  await page.goto("/settings/security");
  await waitForHydration(page, 'input[name="currentPassword"]');

  await page.getByLabel("Current password").fill(oldPassword);
  await page.getByLabel("New password").fill(newPassword);
  await page.getByLabel("Repeat password").fill(newPassword);
  await page.getByRole("button", { name: "Update password" }).click();

  const dialog = page.getByRole("dialog");

  await expect(dialog.getByText("Two-Factor Authentication")).toBeVisible();

  // Empty code is caught client-side.
  await dialog.getByRole("button", { name: "Update password" }).click();
  await expect(dialog.getByText("A code is required")).toBeVisible();

  const codeInput = dialog.locator("input").first();

  // Wrong code is rejected server-side and the dialog stays open.
  await codeInput.fill("000000");
  await dialog.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator("body")).toContainText("The two factor code you provided is invalid");
  await expect(dialog).toBeVisible();

  // Correct code updates the password.
  await codeInput.fill("");
  await codeInput.fill(await getCurrentTotpCode(secret));
  await dialog.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator("body")).toContainText("Password updated");
  await expect(dialog).not.toBeVisible();

  expect(await getUserPasswordHash(user.id)).not.toBe(passwordHashBefore);
});

test("[USER] password update API rejects a missing or wrong 2FA code when 2FA is enabled", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/settings/profile" });

  await apiEnableTwoFactor({ page, password: "password" });

  const passwordHashBefore = await getUserPasswordHash(user.id);

  const missingCodeResponse = await page.request.post("/api/auth/change-password", {
    headers: WEBAPP_ORIGIN_HEADERS,
    data: {
      currentPassword: "password",
      newPassword: "Test123!",
    },
  });

  expect(missingCodeResponse.status()).toBe(400);
  expect(await missingCodeResponse.json()).toMatchObject({
    code: "TWO_FACTOR_MISSING_CREDENTIALS",
  });

  const wrongCodeResponse = await page.request.post("/api/auth/change-password", {
    headers: WEBAPP_ORIGIN_HEADERS,
    data: {
      currentPassword: "password",
      newPassword: "Test123!",
      totpCode: "000000",
    },
  });

  expect(wrongCodeResponse.status()).toBe(400);
  expect(await wrongCodeResponse.json()).toMatchObject({ code: "INCORRECT_TWO_FACTOR_CODE" });

  expect(await getUserPasswordHash(user.id)).toBe(passwordHashBefore);
});
