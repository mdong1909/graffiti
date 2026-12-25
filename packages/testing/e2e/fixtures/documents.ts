import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

import { EDITOR_PATH } from "./file-paths";
import { waitForHydration } from "./hydration";

/** Opens a contract from home, on its file. */
export const openDocument = async (page: Page, title: string) => {
  await waitForHydration(page, "main h1");
  await page.locator("main [data-opens-file]").filter({ hasText: title }).first().click();

  const panel = page.getByRole("dialog", { name: title });

  await expect(panel).toBeVisible();

  return panel;
};

/** Uploads a PDF on the files page and asks for signatures on it, which opens the editor. */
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
