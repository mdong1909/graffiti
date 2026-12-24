import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopeItems, envelopes, fields } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { and, asc, desc, eq } from "drizzle-orm";

import {
  clickAddMyselfButton,
  clickEnvelopeEditorStep,
  openDocumentEnvelopeEditor,
} from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import { getPageCanvas, waitForEditorAutosave } from "../fixtures/page-canvas";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.use({
  storageState: {
    cookies: [],
    origins: [],
  },
});

const examplePdfBuffer = fs.readFileSync(
  path.join(import.meta.dirname, "../../../../assets/example.pdf"),
);

const multiPagePdfBuffer = fs.readFileSync(
  path.join(import.meta.dirname, "../../../../assets/field-font-alignment.pdf"),
);

// --- Shared helpers ---

const getEditButton = (root: Page, index: number) =>
  root.locator('[data-testid^="envelope-item-edit-button-"]').nth(index);

const getEditDialog = (root: Page) => root.getByRole("dialog");

const getEditDialogTitleInput = (root: Page) =>
  root.locator('[data-testid="envelope-item-edit-title-input"]');

const getEditDialogDropzone = (root: Page) =>
  root.locator('[data-testid="envelope-item-edit-dropzone"]');

const getEditDialogSelectedFile = (root: Page) =>
  root.locator('[data-testid="envelope-item-edit-selected-file"]');

const getEditDialogClearFileButton = (root: Page) =>
  root.locator('[data-testid="envelope-item-edit-clear-file"]');

const getEditDialogUpdateButton = (root: Page) =>
  root.locator('[data-testid="envelope-item-edit-update-button"]');

const assertPdfPageCount = async (root: Page, expectedCount: number) => {
  await expect(root.locator("[data-pdf-content]").first()).toHaveAttribute(
    "data-page-count",
    String(expectedCount),
    {
      timeout: 15_000,
    },
  );
};

const navigateToFieldsPage = async (surface: TEnvelopeEditorSurface) => {
  // Set up a recipient first so the fields page is functional.
  await clickAddMyselfButton(surface.root);

  await clickEnvelopeEditorStep(surface.root, "addFields");

  // Wait for the file selector to be visible on the fields page.
  await expect(getEditButton(surface.root, 0)).toBeAttached({ timeout: 10_000 });
};

const openEditDialogOnFieldsPage = async (root: Page, index = 0) => {
  // Hover to reveal the edit button, then click it.
  const editButton = getEditButton(root, index);
  await editButton.click({ force: true });
  await expect(getEditDialog(root)).toBeVisible();
};

// --- Flows ---

const runRenameFlow = async (surface: TEnvelopeEditorSurface) => {
  await navigateToFieldsPage(surface);

  // Open edit dialog and change the title.
  await openEditDialogOnFieldsPage(surface.root);

  const titleInput = getEditDialogTitleInput(surface.root);
  await expect(titleInput).toBeVisible();

  await titleInput.clear();
  await titleInput.fill("Renamed Document");

  // Update button should be disabled without a replacement file.
  await expect(getEditDialogUpdateButton(surface.root)).toBeDisabled();

  // A replacement file is required for the Update button to be enabled.
  const dropzone = getEditDialogDropzone(surface.root);
  await expect(dropzone).toBeVisible();

  const fileInput = dropzone.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "example.pdf",
    mimeType: "application/pdf",
    buffer: examplePdfBuffer,
  });

  await expect(getEditDialogSelectedFile(surface.root)).toBeVisible();

  await getEditDialogUpdateButton(surface.root).click();

  // Dialog should close.
  await expect(getEditDialog(surface.root)).not.toBeVisible({ timeout: 10_000 });
};

const runReplacePdfFlow = async (surface: TEnvelopeEditorSurface) => {
  await navigateToFieldsPage(surface);

  // First, assert the page count is 1 (example.pdf has 1 page).
  await assertPdfPageCount(surface.root, 1);

  // Open edit dialog.
  await openEditDialogOnFieldsPage(surface.root);

  // Select a multi-page PDF via the dropzone.
  const dropzone = getEditDialogDropzone(surface.root);
  await expect(dropzone).toBeVisible();

  const fileInput = dropzone.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "field-font-alignment.pdf",
    mimeType: "application/pdf",
    buffer: multiPagePdfBuffer,
  });

  // Verify file is shown in the selected file display.
  await expect(getEditDialogSelectedFile(surface.root)).toBeVisible();

  // Click Update.
  await getEditDialogUpdateButton(surface.root).click();

  // Dialog should close.
  await expect(getEditDialog(surface.root)).not.toBeVisible({ timeout: 15_000 });

  // After replacement, the page count should be 3 (field-font-alignment.pdf has 3 pages).
  await assertPdfPageCount(surface.root, 3);
};

/**
 * The editor keeps its own copy of the fields. Unless that copy follows the replacement, the next save sends a field
 * on a dropped page back and the server creates it again there.
 */
const runReplaceDropsFieldsFlow = async (surface: TEnvelopeEditorSurface) => {
  const { root } = surface;

  await runReplacePdfFlow(surface);

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, assertFound(surface.envelopeId, "envelope id")),
      with: { envelopeItems: true, recipients: true },
    }),
    "envelope",
  );

  await db.insert(fields).values(
    [1, 3].map((page) => ({
      id: generateDatabaseId("field"),
      envelopeId: envelope.id,
      envelopeItemId: envelope.envelopeItems[0].id,
      recipientId: envelope.recipients[0].id,
      type: FieldType.SIGNATURE,
      page,
      positionX: "10",
      positionY: "10",
      width: "20",
      height: "5",
      customText: "",
      inserted: false,
    })),
  );

  const listFieldPages = async () => {
    const saved = await db.query.fields.findMany({
      where: eq(fields.envelopeId, envelope.id),
    });

    return saved.map((field) => field.page).sort((a, b) => a - b);
  };

  // Reload so the editor holds both fields.
  await root.reload();
  await clickEnvelopeEditorStep(root, "addFields");
  await assertPdfPageCount(root, 3);

  await openEditDialogOnFieldsPage(root);
  await getEditDialogDropzone(root).locator('input[type="file"]').setInputFiles({
    name: "single-page.pdf",
    mimeType: "application/pdf",
    buffer: examplePdfBuffer,
  });
  await expect(getEditDialogSelectedFile(root)).toBeVisible();
  await getEditDialogUpdateButton(root).click();
  await expect(getEditDialog(root)).not.toBeVisible({ timeout: 15_000 });
  await assertPdfPageCount(root, 1);

  await expect.poll(listFieldPages).toEqual([1]);

  await root.getByRole("button", { name: "Signature", exact: true }).click();
  await getPageCanvas(root).click({ position: { x: 200, y: 400 } });
  await waitForEditorAutosave(surface);

  await expect.poll(listFieldPages).toEqual([1, 1]);
};

const runClearFileSelectionFlow = async (surface: TEnvelopeEditorSurface) => {
  await navigateToFieldsPage(surface);

  // Open edit dialog.
  await openEditDialogOnFieldsPage(surface.root);

  // Select a file.
  const dropzone = getEditDialogDropzone(surface.root);
  await expect(dropzone).toBeVisible();

  const fileInput = dropzone.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "to-be-cleared.pdf",
    mimeType: "application/pdf",
    buffer: examplePdfBuffer,
  });

  // Verify file appears.
  await expect(getEditDialogSelectedFile(surface.root)).toBeVisible();
  await expect(getEditDialogDropzone(surface.root)).not.toBeVisible();

  // Click X to clear.
  await getEditDialogClearFileButton(surface.root).click();

  // Dropzone should reappear.
  await expect(getEditDialogDropzone(surface.root)).toBeVisible();
  await expect(getEditDialogSelectedFile(surface.root)).not.toBeVisible();
};

// --- DB assertion ---

const assertRenamePersistedInDatabase = async ({
  surface,
}: {
  surface: TEnvelopeEditorSurface;
}) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.id, surface.envelopeId),
        eq(envelopes.userId, surface.userId),
        eq(envelopes.teamId, surface.teamId),
        eq(envelopes.type, surface.envelopeType),
      ),
      orderBy: desc(envelopes.createdAt),
      with: {
        envelopeItems: {
          orderBy: asc(envelopeItems.order),
        },
      },
    }),
    "envelope",
  );

  expect(envelope.envelopeItems.length).toBeGreaterThanOrEqual(1);
  expect(envelope.envelopeItems[0].title).toBe("Renamed Document");
};

// --- Tests ---

test.describe("document editor", () => {
  test("should rename an envelope item from the fields page", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runRenameFlow(surface);

    await assertRenamePersistedInDatabase({ surface });
  });

  test("should replace a PDF from the fields page", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runReplacePdfFlow(surface);
  });

  test("should not bring back fields on pages a replacement dropped", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runReplaceDropsFieldsFlow(surface);
  });

  test("should clear a selected file before submitting", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runClearFileSelectionFlow(surface);
  });
});
