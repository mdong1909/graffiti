import type { Page } from "@playwright/test";

import { waitForHydration } from "./hydration";

const SEARCH_BOX = 'input[aria-label="Search"]';

/** The search in the header, ready to type in. */
export const openSearch = async (page: Page) => {
  await waitForHydration(page, SEARCH_BOX);

  const search = page.locator(SEARCH_BOX);

  await search.click();

  return search;
};
