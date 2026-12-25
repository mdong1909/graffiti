import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopes, fields } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { addMyselfAsSigner, openDocumentEnvelopeEditor } from "../fixtures/envelope-editor";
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

const getEditButton = (root: Page) => root.locator('[data-testid^="envelope-item-edit-button-"]');

const getEditDialog = (root: Page) => root.getByRole("dialog");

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

const openEditDialog = async (root: Page) => {
  await getEditButton(root).click();
  await expect(getEditDialog(root)).toBeVisible();
};

// --- Flows ---

const runReplacePdfFlow = async (surface: TEnvelopeEditorSurface) => {
  // First, assert the page count is 1 (example.pdf has 1 page).
  await assertPdfPageCount(surface.root, 1);

  // Open edit dialog.
  await openEditDialog(surface.root);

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

  await addMyselfAsSigner(root);
  await runReplacePdfFlow(surface);

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, assertFound(surface.envelopeId, "envelope id")),
      with: { envelopeItems: true, recipients: true },
    }),
    "envelope",
  );

  const keptFieldId = generateDatabaseId("field");

  await db.insert(fields).values(
    [
      { id: keptFieldId, page: 1 },
      { id: generateDatabaseId("field"), page: 3 },
    ].map(({ id, page }) => ({
      id,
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

  const listFields = async () =>
    await db.query.fields.findMany({
      where: eq(fields.envelopeId, envelope.id),
      columns: {
        id: true,
        page: true,
        type: true,
        recipientId: true,
      },
    });

  // Reload so the editor holds both fields.
  await root.reload();
  await assertPdfPageCount(root, 3);

  await openEditDialog(root);
  await getEditDialogDropzone(root).locator('input[type="file"]').setInputFiles({
    name: "single-page.pdf",
    mimeType: "application/pdf",
    buffer: examplePdfBuffer,
  });
  await expect(getEditDialogSelectedFile(root)).toBeVisible();
  await getEditDialogUpdateButton(root).click();
  await expect(getEditDialog(root)).not.toBeVisible({ timeout: 15_000 });
  await assertPdfPageCount(root, 1);

  await expect.poll(listFields).toEqual([
    {
      id: keptFieldId,
      page: 1,
      type: FieldType.SIGNATURE,
      recipientId: envelope.recipients[0].id,
    },
  ]);

  await root.getByRole("button", { name: "Signature", exact: true }).click();
  await getPageCanvas(root).click({ position: { x: 200, y: 400 } });
  await waitForEditorAutosave(surface);

  await expect.poll(async () => (await listFields()).map(({ page }) => page)).toEqual([1, 1]);
};

const runClearFileSelectionFlow = async (surface: TEnvelopeEditorSurface) => {
  // Open edit dialog.
  await openEditDialog(surface.root);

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

// --- Tests ---

test.describe("document editor", () => {
  test("should not bring back fields on pages a replacement dropped", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runReplaceDropsFieldsFlow(surface);
  });

  test("should clear a selected file before submitting", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runClearFileSelectionFlow(surface);
  });
});
