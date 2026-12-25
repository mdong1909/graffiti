import { db } from "@db/client";
import { documentAuditLogs, envelopes } from "@db/schema/index";
import { seedDraftDocument, seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { nanoid } from "@graffiti/shared/id.ts";
import { desc, eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { findFileEditPath } from "../fixtures/file-paths";
import { expectTextToBeVisible } from "../fixtures/generic";
import { getKonvaElementCountForPage } from "../fixtures/konva";
import { expect, test } from "../fixtures/test";
import type { Page, Request } from "../fixtures/test";

test.use({
  storageState: {
    cookies: [],
    origins: [],
  },
});

/** The PDF's own name, which downloads and emails use, is changed in the "Edit PDF" dialog. */
const openEditPdfDialog = async (page: Page) => {
  await page.getByRole("button", { name: "Edit PDF" }).click();

  const dialog = page.getByRole("dialog", { name: "Edit PDF" });
  await expect(dialog).toBeVisible();

  return dialog;
};

const renameFile = async (page: Page, title: string) => {
  const dialog = await openEditPdfDialog(page);

  const updateButton = dialog.getByRole("button", { name: "Update" });

  // Nothing to update yet.
  await expect(updateButton).toBeDisabled();

  await dialog.getByLabel("File name").fill(title);
  await updateButton.click();

  return dialog;
};

const openDraftDocumentEditor = async (page: Page) => {
  const recipientEmail = `recipient-${nanoid()}@test.graffiti.test`;
  const { user, team } = await seedUser();
  const document = await seedDraftDocument(user, team.id, [recipientEmail]);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: await findFileEditPath(document.id),
  });

  await expect(page.getByTestId("envelope-title-input")).toBeEnabled();

  return document;
};

const getEnvelopeWithItems = async (envelopeId: string) => {
  return assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        envelopeItems: true,
      },
    }),
    "envelope",
  );
};

const expectSavedTitles = async (envelopeId: string, title: string, fileName: string) => {
  await expect
    .poll(async () => {
      const envelope = await getEnvelopeWithItems(envelopeId);

      return [envelope.title, envelope.envelopeItems[0].title];
    })
    .toEqual([title, fileName]);
};

const isRenameRequest = (request: Request) =>
  request.method() === "POST" && (request.postData() ?? "").includes('"envelope.renameItem"');

/**
 * Holds the next rename request until released, so the editor can be used while it is in flight.
 */
const holdNextRenameRequest = async (page: Page) => {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();

  let isHeld = false;

  await page.route("**/fate", async (route) => {
    if (isRenameRequest(route.request()) && !isHeld) {
      isHeld = true;
      await released;
    }

    await route.continue();
  });

  return release;
};

const failNextRenameRequest = async (page: Page) => {
  let hasFailed = false;

  await page.route("**/fate", async (route) => {
    if (isRenameRequest(route.request()) && !hasFailed) {
      hasFailed = true;
      await route.abort();
      return;
    }

    await route.continue();
  });
};

test.describe("renaming an envelope and its file", () => {
  test("edit envelope and item titles", async ({ page }) => {
    const document = await openDraftDocumentEditor(page);

    // Edit the envelope title in the header.
    const envelopeTitleInput = page.locator('[data-testid="envelope-title-input"]');
    await expect(envelopeTitleInput).toBeEnabled();
    await envelopeTitleInput.fill("Updated Title");
    await envelopeTitleInput.blur();

    const matchTitlePrompt = page.getByRole("dialog", { name: "Rename the file too?" });
    await expect(matchTitlePrompt).toBeVisible();
    await matchTitlePrompt.getByRole("button", { name: "Keep file name" }).click();
    await expect(matchTitlePrompt).toBeHidden();

    await expect(await renameFile(page, "Updated Item Title")).toBeHidden();
    await expectSavedTitles(document.id, "Updated Title", "Updated Item Title");

    const updatedEnvelope = assertFound(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, document.id),
        with: {
          envelopeItems: true,
          auditLogs: {
            orderBy: desc(documentAuditLogs.createdAt),
          },
        },
      }),
      "envelope",
    );

    // Verify audit logs were created for both title changes.
    const titleAuditLog = updatedEnvelope.auditLogs.find(
      (log) => log.type === "DOCUMENT_TITLE_UPDATED",
    );
    expect(titleAuditLog).toBeDefined();

    const itemAuditLog = updatedEnvelope.auditLogs.find(
      (log) => log.type === "ENVELOPE_ITEM_UPDATED",
    );
    expect(itemAuditLog).toBeDefined();
  });

  test("rename the only envelope item after changing the envelope title", async ({ page }) => {
    const document = await openDraftDocumentEditor(page);

    const envelopeTitleInput = page.locator('[data-testid="envelope-title-input"]');
    await envelopeTitleInput.fill("Matched Title");
    await envelopeTitleInput.press("Enter");

    const matchTitlePrompt = page.getByRole("dialog", { name: "Rename the file too?" });
    await expect(matchTitlePrompt).toBeVisible();
    await expect(matchTitlePrompt.getByText(`${document.title}.pdf`)).toBeVisible();
    await expect(matchTitlePrompt.getByText("Matched Title.pdf")).toBeVisible();

    // The prompt stays open while working elsewhere in the editor.
    await page.locator('button[title="Zoom in"]').click();
    await expect(matchTitlePrompt).toBeVisible();

    await matchTitlePrompt.getByRole("button", { name: "Rename file" }).click();
    await expect(matchTitlePrompt).toBeHidden();

    await expectSavedTitles(document.id, "Matched Title", "Matched Title");
  });

  test("rename the file without doubling its .pdf extension", async ({ page }) => {
    const document = await openDraftDocumentEditor(page);

    const envelopeTitleInput = page.locator('[data-testid="envelope-title-input"]');
    await envelopeTitleInput.fill("Renamed Contract.pdf");
    await envelopeTitleInput.press("Enter");

    const matchTitlePrompt = page.getByRole("dialog", { name: "Rename the file too?" });
    await expect(matchTitlePrompt.getByText("Renamed Contract.pdf")).toBeVisible();
    await matchTitlePrompt.getByRole("button", { name: "Rename file" }).click();
    await expect(matchTitlePrompt).toBeHidden();

    await expectSavedTitles(document.id, "Renamed Contract.pdf", "Renamed Contract");
  });

  test("keep the envelope item name when declining the rename", async ({ page }) => {
    const document = await openDraftDocumentEditor(page);

    const envelopeTitleInput = page.locator('[data-testid="envelope-title-input"]');
    await envelopeTitleInput.fill("Declined Title");
    await envelopeTitleInput.blur();

    const matchTitlePrompt = page.getByRole("dialog", { name: "Rename the file too?" });
    await expect(matchTitlePrompt).toBeVisible();
    await matchTitlePrompt.getByRole("button", { name: "Keep file name" }).click();
    await expect(matchTitlePrompt).toBeHidden();

    // Blurring again without another change must not prompt again.
    await envelopeTitleInput.focus();
    await envelopeTitleInput.blur();
    await expectSavedTitles(document.id, "Declined Title", document.title);
    await expect(matchTitlePrompt).toBeHidden();
  });

  test("show the rename prompt after a dialog opened by the click that ends the edit closes", async ({
    page,
  }) => {
    await openDraftDocumentEditor(page);

    await page.locator('[data-testid="envelope-title-input"]').fill("Title Before Dialog");
    const dialog = await openEditPdfDialog(page);

    // Escape closes the dialog on top, and the prompt underneath stays open.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("dialog", { name: "Rename the file too?" })).toBeVisible();
  });

  test("a file name typed during a slow header rename is kept", async ({ page }) => {
    const document = await openDraftDocumentEditor(page);

    const releaseRename = await holdNextRenameRequest(page);

    const envelopeTitleInput = page.locator('[data-testid="envelope-title-input"]');
    await envelopeTitleInput.fill("Header Rename");
    await envelopeTitleInput.press("Enter");

    const matchTitlePrompt = page.getByRole("dialog", { name: "Rename the file too?" });
    const renameRequest = page.waitForRequest(isRenameRequest);

    await matchTitlePrompt.getByRole("button", { name: "Rename file" }).click();
    await renameRequest;

    // Edit the file name while the header rename is still in flight.
    const dialog = await renameFile(page, "Typed Later");

    releaseRename();
    await expect(dialog).toBeHidden();
    await expectSavedTitles(document.id, "Header Rename", "Typed Later");
  });

  test("a failed rename is reported", async ({ page }) => {
    const document = await openDraftDocumentEditor(page);

    await failNextRenameRequest(page);

    const envelopeTitleInput = page.locator('[data-testid="envelope-title-input"]');
    await envelopeTitleInput.fill("Failed Title");
    await envelopeTitleInput.press("Enter");

    const matchTitlePrompt = page.getByRole("dialog", { name: "Rename the file too?" });
    await matchTitlePrompt.getByRole("button", { name: "Rename file" }).click();

    await expectTextToBeVisible(page, "Changes not saved");

    const updatedEnvelope = await getEnvelopeWithItems(document.id);

    expect(updatedEnvelope.envelopeItems[0].title).toBe(document.title);
  });
});

test("a sent document's editor only shows it, and says why", async ({ page }) => {
  const { user, team } = await seedUser();
  const document = await seedPendingDocument(user, team.id, [
    `recipient-${nanoid()}@test.graffiti.test`,
  ]);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: await findFileEditPath(document.id),
  });

  await expect(page.getByText("This document has been sent")).toBeVisible();
  await expect(page.getByTestId("envelope-title-input")).toBeDisabled();
  expect(await getKonvaElementCountForPage(page, 1, ".field-group")).toBeGreaterThan(0);
  await expect(page.getByRole("complementary", { name: "Fields" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit PDF" })).toHaveCount(0);
});
