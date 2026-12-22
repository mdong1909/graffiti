import { seedUser } from "@db/seed/users";

import { checkSessionValid } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("[USER] can sign in using email and password", async ({ page }: { page: Page }) => {
  const { user } = await seedUser();

  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign In" }).click();

  await page.waitForURL("/esignature");
  await expect(page).toHaveURL("/esignature");
});

test("[USER] cannot sign in with a wrong password", async ({ page }: { page: Page }) => {
  const { user } = await seedUser();

  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign In" }).click();

  await expect(page.getByText("The email or password provided is incorrect")).toBeVisible();
  await expect(page).toHaveURL("/signin");
  expect(await checkSessionValid(page)).toBe(false);
});

test("[USER] a sign-in sent before the page has loaded its script keeps the password out of the URL", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("/signin");
  await page.getByLabel("Email").fill("someone@test.graffiti.test");
  await page.getByLabel("Password", { exact: true }).fill("typed-early");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForLoadState();

  expect(page.url()).not.toContain("typed-early");

  await context.close();
});
