import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import type { Page } from "@playwright/test";
import { test as base } from "@playwright/test";

import { E2E_BASE_URL } from "./dev-server";

// Lib helpers read `getAppUrl()` (and `formatPath` its base path), which has no config source in a spec
// process and would fall back to `http://localhost:3000`.
setConfigSource(() => ({ APP_URL: E2E_BASE_URL }));

export { expect } from "@playwright/test";
export type * from "@playwright/test";

// A CI runner serves `vp dev` pages to many workers at once and is far slower than a laptop.
const HYDRATION_TIMEOUT = process.env.CI ? 45_000 : 15_000;

/**
 * `page.goto` resolves on `load`, but React hydrates the page after that, and hydration resets any
 * controlled input a test has already filled. After loading an HTML page this waits for the mark
 * the root layout sets once hydration has finished.
 */
const waitForHydrationAfterGoto = (page: Page) => {
  const goto = page.goto.bind(page);

  page.goto = async (url, options) => {
    const response = await goto(url, options);

    const contentType = response?.headers()["content-type"] ?? "";

    if (contentType.includes("text/html")) {
      await page.waitForFunction(
        () => document.documentElement.dataset.hydrated === "true",
        undefined,
        {
          timeout: HYDRATION_TIMEOUT,
        },
      );
    }

    return response;
  };
};

export const test = base.extend({
  page: async ({ page }, providePage) => {
    waitForHydrationAfterGoto(page);

    await providePage(page);
  },
});
