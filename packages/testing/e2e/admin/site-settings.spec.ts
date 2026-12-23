import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

// Every test here changes the one banner the whole site has.
test.describe.configure({ mode: "serial" });

test("[ADMIN][SITE_SETTINGS]: the banner shows its message as text, in its tone, until it's reset", async ({
  page,
}) => {
  const { user } = await seedUser({
    name: "Banner Admin",
  });
  const message = "Closed on Friday <b>all day</b>";

  await apiSignin({ page, email: user.email, redirectPath: "/admin" });
  await expect(page).toHaveURL("/admin/site-settings");

  await waitForHydration(page, '[aria-label="Change Message"]');
  await page.getByRole("button", { name: "Change Message" }).click();
  await page.getByRole("textbox", { name: "Message" }).fill(message);
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByTestId("site-banner")).toHaveText(message);
  await expect(page.getByText(/Changed by Banner Admin on/).first()).toBeVisible();

  await page.getByRole("button", { name: "Reset Message" }).click();
  await expect(page.getByTestId("site-banner")).toHaveCount(0);
  await expect(page.getByText("No banner", { exact: true })).toBeVisible();
});

test("[ADMIN][SITE_SETTINGS]: a tone saved while the message is still saving keeps both", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/admin/site-settings" });
  await waitForHydration(page, '[aria-label="Change Message"]');

  const messageField = page.getByRole("textbox", { name: "Message" });

  await page.getByRole("button", { name: "Change Tone" }).click();
  await page.getByRole("combobox", { name: "Tone" }).click();
  await page.getByRole("option", { name: "Urgent" }).click();
  await page.getByRole("button", { name: "Change Message" }).click();
  await messageField.fill("Water off at noon");

  // Holds the first save until the second has been asked for.
  const { promise: held, resolve: release } = Promise.withResolvers<void>();

  await page.route("**/fate**", async (route) => {
    await held;
    await route.continue();
  });

  const saveButtons = page.getByRole("button", { name: "Save", exact: true });

  await saveButtons.first().click();
  await expect(messageField).toBeDisabled();
  await saveButtons.last().click();
  release();

  const banner = page.getByTestId("site-banner");

  await expect(page.getByRole("button", { name: "Change Tone" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Change Message" })).toBeVisible();
  await expect(banner).toHaveText("Water off at noon");
  await expect(page.getByRole("button", { name: "Reset Tone" })).toBeVisible();

  await page.getByRole("button", { name: "Reset Message" }).click();
  await expect(banner).toHaveCount(0);
  await page.getByRole("button", { name: "Reset Tone" }).click();
  await expect(page.getByRole("button", { name: "Reset Tone" })).toHaveCount(0);
});
