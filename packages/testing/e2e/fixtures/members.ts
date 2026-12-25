import type { Page } from "@playwright/test";

import { waitForHydration } from "./hydration";

/** Finds people in the team settings' Members, whose first page can be full of other tests' people. */
export const searchMembers = async (page: Page, words: string) => {
  await waitForHydration(page, 'input[aria-label="Search members"]');

  const members = page.getByRole("region", { name: "Members" });

  await members.getByRole("textbox", { name: "Search members" }).fill(words);

  return members;
};
