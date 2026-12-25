import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

import { EDITOR_PATH } from "./file-paths";
import { waitForHydration } from "./hydration";

/** Opens a contract from home, on its file. The menu there has what can be done with it. */
export const openDocument = async (page: Page, title: string) => {
  await waitForHydration(page, "main h1");
  // A file on its own in a pile opens from the pile, and any other from its tile.
  await page.locator("main [data-opens-file]").filter({ hasText: title }).first().click();
  await expect(page.getByTestId("document-page-view-action-btn")).toBeVisible();

  return page.getByTestId("document-page-view-action-btn");
};

/** Uploads a PDF on home and asks for signatures on it, which opens the editor. */
export const startRequest = async (page: Page, { path, name }: { path: string; name: string }) => {
  await waitForHydration(page, "main h1");
  await page.locator("input[type=file]").setInputFiles(path);
  await page.getByRole("article", { name }).click();
  await page
    .getByRole("dialog", { name })
    .getByRole("button", { name: "Request signatures" })
    .click();
  await page.waitForURL(EDITOR_PATH);
};

/** Turns an open file's panel from its PDF to who signs it. */
export const showFileDetails = async (page: Page) => {
  await page.getByRole("dialog").locator("label").filter({ hasText: "Details" }).click();
};
