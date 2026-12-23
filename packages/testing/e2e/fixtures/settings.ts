import type { Page } from "@playwright/test";

import { waitForHydration } from "./hydration";

/** Opens the password form on the signed-in person's settings page. */
export const openPasswordForm = async (page: Page) => {
  // The page renders on the server, so the button shows before React can handle a click on it.
  await waitForHydration(page, '[aria-label="Change password"]');
  await page.getByRole("button", { name: "Change password" }).click();
};
