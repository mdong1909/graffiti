import { db } from "@db/client";
import { seedUser } from "@db/seed/users";

import { getAppUrl } from "../fixtures/app-url";
import { apiSignin, apiSignout, checkSessionValid } from "../fixtures/authentication";
import { getDevInboxLink, waitForDevInboxMessage } from "../fixtures/dev-inbox";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const WEBAPP_BASE_URL = getAppUrl();

test.use({ storageState: { cookies: [], origins: [] } });

test("[USER] can reset password via forgot password", async ({ page }: { page: Page }) => {
  const oldPassword = "Test123!";
  const newPassword = "Test124!";

  const { user } = await seedUser({
    password: oldPassword,
  });

  await page.goto(`${WEBAPP_BASE_URL}/signin`);
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(`${WEBAPP_BASE_URL}/forgot-password`);

  await page.getByRole("textbox", { name: "Email" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(user.email);

  await expect(page.getByRole("button", { name: "Reset Password" })).toBeEnabled();
  await page.getByRole("button", { name: "Reset Password" }).click();

  await expect(page.locator("body")).toContainText("Email sent!", {
    timeout: 10_000,
  });

  // Better Auth's link verifies the token, then redirects to the reset page with it.
  await page.goto(await getResetLink(user.email));

  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByLabel("Repeat Password").fill(newPassword);

  // Ensure both fields are filled before clicking
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue(newPassword);
  await expect(page.getByLabel("Repeat Password")).toHaveValue(newPassword);

  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page.locator("body")).toContainText("Your password has been updated successfully.");

  const resetEvents = await db.query.userSecurityAuditLogs.findMany({
    where: (table, { and, eq }) => and(eq(table.userId, user.id), eq(table.type, "PASSWORD_RESET")),
  });

  expect(resetEvents).toHaveLength(1);

  // Assert sign in works.
  await apiSignin({
    page,
    email: user.email,
    password: newPassword,
    redirectPath: "/settings/profile",
  });

  await page.waitForURL("/settings/profile");
  await expect(page).toHaveURL("/settings/profile");
});

test("[USER] can reset password via user settings", async ({ page }: { page: Page }) => {
  const oldPassword = "Test123!";
  const newPassword = "Test124!";

  const { user } = await seedUser({
    password: oldPassword,
  });

  await apiSignin({
    page,
    email: user.email,
    password: oldPassword,
    redirectPath: "/settings/security",
  });

  await page.getByLabel("Current password").fill(oldPassword);
  await page.getByLabel("New password").fill(newPassword);
  await page.getByLabel("Repeat password").fill(newPassword);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator("body")).toContainText("Password updated");

  await waitForDevInboxMessage({
    to: user.email,
    subject: "Your password was changed",
  });

  await apiSignout({
    page,
  });

  // Assert sign in works.
  await apiSignin({
    page,
    email: user.email,
    password: newPassword,
    redirectPath: "/settings/profile",
  });

  await page.waitForURL("/settings/profile");
  await expect(page).toHaveURL("/settings/profile");
});

test("[USER] password reset invalidates all sessions", async ({ page }: { page: Page }) => {
  const oldPassword = "Test123!";
  const newPassword = "Test124!";

  const { user } = await seedUser({
    password: oldPassword,
  });

  await apiSignin({
    page,
    email: user.email,
    password: oldPassword,
    redirectPath: "/settings/profile",
  });

  expect(await checkSessionValid(page)).toBe(true);

  const initialCookies = await page.context().cookies();

  await page.context().clearCookies();

  await page.goto(`${WEBAPP_BASE_URL}/signin`);
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(`${WEBAPP_BASE_URL}/forgot-password`);
  await page.getByRole("textbox", { name: "Email" }).fill(user.email);
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page.locator("body")).toContainText("Email sent!", {
    timeout: 10_000,
  });

  await page.goto(await getResetLink(user.email));
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByLabel("Repeat Password").fill(newPassword);
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page.locator("body")).toContainText("Your password has been updated successfully.");

  await page.context().addCookies(initialCookies);

  await page.goto(`${WEBAPP_BASE_URL}/settings/profile`);
  await expect(page).toHaveURL(/\/signin\?returnTo=/);

  expect(await checkSessionValid(page)).toBe(false);

  await apiSignin({
    page,
    email: user.email,
    password: newPassword,
    redirectPath: "/settings/profile",
  });

  await page.waitForURL("/settings/profile");
  expect(await checkSessionValid(page)).toBe(true);
});

test("[USER] password update invalidates other sessions but keeps current", async ({
  page,
}: {
  page: Page;
}) => {
  const oldPassword = "Test123!";
  const newPassword = "Test124!";

  const { user } = await seedUser({
    password: oldPassword,
  });

  await apiSignin({
    page,
    email: user.email,
    password: oldPassword,
    redirectPath: "/settings/profile",
  });

  expect(await checkSessionValid(page)).toBe(true);

  const initialCookies = await page.context().cookies();

  await page.context().clearCookies();
  await apiSignin({
    page,
    email: user.email,
    password: oldPassword,
    redirectPath: "/settings/profile",
  });

  expect(await checkSessionValid(page)).toBe(true);

  await page.goto(`${WEBAPP_BASE_URL}/settings/security`);
  await page.getByLabel("Current password").fill(oldPassword);
  await page.getByLabel("New password").fill(newPassword);
  await page.getByLabel("Repeat password").fill(newPassword);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator("body")).toContainText("Password updated");

  const finalCookies = await page.context().cookies();

  await page.context().clearCookies();
  await page.context().addCookies(initialCookies);
  await page.goto(`${WEBAPP_BASE_URL}/settings/profile`);
  await expect(page).toHaveURL(/\/signin\?returnTo=/);
  expect(await checkSessionValid(page)).toBe(false);

  await page.context().clearCookies();
  await page.context().addCookies(finalCookies);
  await page.goto(`${WEBAPP_BASE_URL}/settings/security`);
  await expect(page).toHaveURL(`${WEBAPP_BASE_URL}/settings/security`);
  expect(await checkSessionValid(page)).toBe(true);
});

const getResetLink = async (email: string) =>
  await getDevInboxLink({
    to: email,
    subject: "Forgot Password?",
    pathIncludes: "/reset-password/",
  });
