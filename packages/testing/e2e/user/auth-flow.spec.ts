import { seedUser } from "@db/seed/users";

import { checkSessionValid } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.use({ storageState: { cookies: [], origins: [] } });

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

test("[USER] the sign-in button stays busy until the next page opens", async ({ page }) => {
  const { user } = await seedUser();

  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("password");

  // Kept in the page's storage, because Playwright can't read a page the browser is leaving.
  await page.locator("form").evaluate((form) => {
    const states: Array<string> = [];

    const observer = new MutationObserver(() => {
      const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      const state = `${button?.textContent}, ${button?.dataset.loading ? "busy" : "ready"}`;

      if (state !== states.at(-1)) {
        states.push(state);
        sessionStorage.setItem("button-states", JSON.stringify(states));
      }
    });

    observer.observe(form, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
  });

  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL("/");

  const states = await page.evaluate(() => sessionStorage.getItem("button-states"));

  // A fast navigation finishes before the delayed label appears.
  expect([
    JSON.stringify(["Sign In, busy"]),
    JSON.stringify(["Sign In, busy", "Signing in…, busy"]),
  ]).toContain(states);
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
