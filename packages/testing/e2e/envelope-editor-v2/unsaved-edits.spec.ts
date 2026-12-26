import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { eq } from "drizzle-orm";

import { openDocumentEnvelopeEditor } from "../fixtures/envelope-editor";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

/** Loses every save the editor makes, as a dropped connection would, until it's called. */
const loseSaves = async (page: Page) => {
  await page.route("**/fate", async (route) => {
    if ((route.request().postData() ?? "").includes('"mutation"')) {
      await route.abort("internetdisconnected");
    } else {
      await route.fallback();
    }
  });

  return async () => await page.unroute("**/fate");
};

const rename = async (page: Page, title: string) => {
  await page.getByRole("button", { name: "Rename" }).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(title);
  await page.keyboard.press("Enter");
};

const findTitle = async (envelopeId: string) =>
  (
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      columns: {
        title: true,
      },
    })
  )?.title;

test("asks before leaving the editor while a change couldn't be saved, and leaves once it is", async ({
  page,
}) => {
  const { envelopeId } = await openDocumentEnvelopeEditor(page);
  const reconnect = await loseSaves(page);

  await rename(page, "Kept through a lost connection");
  await expect(page.getByText("Changes not saved")).toBeVisible();

  const question = page.getByRole("dialog", { name: "Leave without saving?" });

  await page.getByRole("link", { name: "Back to file" }).click();
  await expect(question).toBeVisible();
  await question.getByRole("button", { name: "Stay" }).click();
  await expect(question).toBeHidden();
  await expect(page).toHaveURL(/\/edit$/);
  await expect(page.getByRole("button", { name: "Kept through a lost connection" })).toBeVisible();

  await reconnect();
  await page.getByRole("link", { name: "Back to file" }).click();
  await expect(page).toHaveURL(/\/files\?file=/);
  expect(await findTitle(envelopeId)).toBe("Kept through a lost connection");
});

test("saves a change just made before leaving the editor, without asking", async ({ page }) => {
  const { envelopeId } = await openDocumentEnvelopeEditor(page);

  await rename(page, "Saved on the way out");
  await page.getByRole("link", { name: "Back to file" }).click();
  await expect(page).toHaveURL(/\/files\?file=/);
  expect(await findTitle(envelopeId)).toBe("Saved on the way out");
});

test("leaves a change behind when told to", async ({ page }) => {
  const { envelopeId } = await openDocumentEnvelopeEditor(page);
  const title = await findTitle(envelopeId);
  const reconnect = await loseSaves(page);

  await rename(page, "Left behind");
  await expect(page.getByText("Changes not saved")).toBeVisible();
  await page.getByRole("link", { name: "Back to file" }).click();
  await page
    .getByRole("dialog", { name: "Leave without saving?" })
    .getByRole("button", { name: "Leave" })
    .click();
  await expect(page).toHaveURL(/\/files\?file=/);

  await reconnect();
  // Longer than the first retry waits.
  await page.waitForTimeout(3000);
  expect(await findTitle(envelopeId)).toBe(title);
});
