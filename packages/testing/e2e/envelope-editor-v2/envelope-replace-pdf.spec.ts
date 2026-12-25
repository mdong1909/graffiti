import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq } from "drizzle-orm";

import { addMyselfAsSigner, openDocumentEnvelopeEditor } from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import { getKonvaElementCountForPage } from "../fixtures/konva";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.use({
  storageState: {
    cookies: [],
    origins: [],
  },
});

type TestFilePayload = {
  name: string;
  mimeType: string;
  buffer: Buffer;
};

const examplePdfBuffer = fs.readFileSync(
  path.join(import.meta.dirname, "../../../../assets/example.pdf"),
);

const multiPagePdfBuffer = fs.readFileSync(
  path.join(import.meta.dirname, "../../../../assets/field-font-alignment.pdf"),
);

const createPdfPayload = (name: string, buffer: Buffer = examplePdfBuffer): TestFilePayload => ({
  name,
  mimeType: "application/pdf",
  buffer,
});

// --- Shared helpers ---

const replaceEnvelopeItemPdf = async (root: Page, file: TestFilePayload) => {
  await root.getByRole("button", { name: "Edit PDF" }).click();

  const dialog = root.getByRole("dialog", { name: "Edit PDF" });

  await dialog.locator('input[type="file"]').setInputFiles(file);
  await expect(dialog.getByTestId("envelope-item-edit-selected-file")).toBeVisible();
  await dialog.getByRole("button", { name: "Update" }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
};

const assertPdfPageCount = async (root: Page, expectedCount: number) => {
  await expect(root.locator("[data-pdf-content]").first()).toHaveAttribute(
    "data-page-count",
    String(expectedCount),
    {
      timeout: 15_000,
    },
  );
};

const placeFieldOnPdf = async (
  root: Page,
  fieldName: "Signature" | "Text",
  position: { x: number; y: number },
) => {
  await root.getByRole("button", { name: fieldName, exact: true }).click();

  const canvas = root.locator(".konva-container canvas").first();
  await expect(canvas).toBeVisible();
  await canvas.click({ position });
};

const scrollToPage = async (root: Page, pageNumber: number) => {
  const pageImage = root.locator(`img[data-page-number="${pageNumber}"]`);
  await pageImage.scrollIntoViewIfNeeded();
  await expect(pageImage).toBeVisible({ timeout: 10_000 });
  // Wait for the Konva stage to initialize after virtualized rendering.
  await root.waitForTimeout(1000);
};

const placeFieldOnPage = async (
  root: Page,
  pageNumber: number,
  fieldName: "Signature" | "Text",
  position: { x: number; y: number },
) => {
  await root.getByRole("button", { name: fieldName, exact: true }).click();

  if (pageNumber > 1) {
    await scrollToPage(root, pageNumber);
  }

  // Find the canvas corresponding to this page number via Konva stages.
  // Since the virtualized list may have multiple canvases, we target the one
  // that belongs to the correct page by using the evaluate approach.
  const canvas = root.locator(".konva-container canvas");

  if (pageNumber === 1) {
    await expect(canvas.first()).toBeVisible();
    await canvas.first().click({ position });
  } else {
    // For multi-page, find the canvas at the page position.
    // The canvases are rendered in page order within the viewport.
    // After scrolling to page N, it should be visible. We use nth based on
    // the page index among currently rendered canvases.
    // A more reliable approach: click on the page's img and offset into canvas.
    const pageImg = root.locator(`img[data-page-number="${pageNumber}"]`);
    const pageBox = await pageImg.boundingBox();

    if (!pageBox) {
      throw new Error(`Could not find bounding box for page ${pageNumber}`);
    }

    // Click at the desired position relative to the page image.
    // The Konva canvas overlays the image, so clicking at the same coordinates works.
    await root.mouse.click(pageBox.x + position.x, pageBox.y + position.y);
  }
};

// --- Test 1: Basic replace flow ---

type BasicReplaceFlowResult = {
  originalDocumentDataId: string | null;
};

const runBasicReplaceFlow = async (
  surface: TEnvelopeEditorSurface,
): Promise<BasicReplaceFlowResult> => {
  const { root } = surface;

  // Record the original documentDataId so we can assert it changed after replace.
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.id, surface.envelopeId),
        eq(envelopes.userId, surface.userId),
        eq(envelopes.teamId, surface.teamId),
      ),
      with: {
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  const originalDocumentDataId = envelope.envelopeItems[0].documentDataId;

  await root.locator("[data-pdf-content]").first().waitFor({ state: "visible", timeout: 15_000 });
  await assertPdfPageCount(root, 1);

  // Replace the PDF.
  await replaceEnvelopeItemPdf(root, createPdfPayload("replace-test-new.pdf"));

  await root.locator("[data-pdf-content]").first().waitFor({ state: "visible", timeout: 15_000 });
  await assertPdfPageCount(root, 1);

  return { originalDocumentDataId };
};

const assertBasicReplaceInDatabase = async ({
  surface,
  originalDocumentDataId,
}: {
  surface: TEnvelopeEditorSurface;
  originalDocumentDataId: string | null;
}) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.id, surface.envelopeId),
        eq(envelopes.userId, surface.userId),
        eq(envelopes.teamId, surface.teamId),
      ),
      orderBy: desc(envelopes.createdAt),
      with: {
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  expect(envelope.envelopeItems).toHaveLength(1);

  const item = envelope.envelopeItems[0];

  // The documentDataId should have changed after replace.
  if (originalDocumentDataId) {
    expect(item.documentDataId).not.toBe(originalDocumentDataId);
  }

  // Verify documentDataId is a valid non-empty string.
  expect(item.documentDataId).toBeTruthy();
  expect(typeof item.documentDataId).toBe("string");
};

// --- Test 2: Field cleanup replace flow ---

type FieldCleanupFlowResult = {
  recipientEmail: string;
};

const setupRecipient = async (surface: TEnvelopeEditorSurface): Promise<string> => {
  await addMyselfAsSigner(surface.root);
  return surface.userEmail;
};

const runFieldCleanupReplaceFlow = async (
  surface: TEnvelopeEditorSurface,
): Promise<FieldCleanupFlowResult> => {
  const { root } = surface;

  // Step 1: Replace the existing 1-page PDF with a 3-page one.
  await replaceEnvelopeItemPdf(root, createPdfPayload("multi-page.pdf", multiPagePdfBuffer));

  // Step 2: Add a recipient.
  const recipientEmail = await setupRecipient(surface);

  // Step 3: Verify the 3-page PDF is loaded.
  await root.locator("[data-pdf-content]").first().waitFor({ state: "visible", timeout: 15_000 });
  await assertPdfPageCount(root, 3);

  // Step 4: Place a Signature field on page 1.
  await placeFieldOnPdf(root, "Signature", { x: 120, y: 140 });
  let fieldCountPage1 = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCountPage1).toBe(1);

  // Step 5: Scroll to page 2 and place a Text field.
  await placeFieldOnPage(root, 2, "Text", { x: 120, y: 140 });
  const fieldCountPage2 = await getKonvaElementCountForPage(root, 2, ".field-group");
  expect(fieldCountPage2).toBe(1);

  // Step 6: Replace with 1-page PDF.
  await replaceEnvelopeItemPdf(root, createPdfPayload("single-page.pdf"));

  await root.locator("[data-pdf-content]").first().waitFor({ state: "visible", timeout: 15_000 });

  // PDF should now be 1 page.
  await assertPdfPageCount(root, 1);

  // Page 1 field should survive.
  fieldCountPage1 = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCountPage1).toBe(1);

  return { recipientEmail };
};

const assertFieldCleanupInDatabase = async ({
  surface,
  recipientEmail,
}: {
  surface: TEnvelopeEditorSurface;
  recipientEmail: string;
}) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.id, surface.envelopeId),
        eq(envelopes.userId, surface.userId),
        eq(envelopes.teamId, surface.teamId),
      ),
      orderBy: desc(envelopes.createdAt),
      with: {
        fields: true,
        recipients: true,
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  const recipient = envelope.recipients.find((r) => r.email === recipientEmail);
  expect(recipient).toBeDefined();

  // Only the page-1 field should remain.
  expect(envelope.fields).toHaveLength(1);
  expect(envelope.fields[0].page).toBe(1);
  expect(envelope.fields[0].type).toBe(FieldType.SIGNATURE);
  expect(envelope.fields[0].recipientId).toBe(recipient?.id);

  // The envelope item should have a 1-page PDF (documentDataId should exist).
  expect(envelope.envelopeItems).toHaveLength(1);
  expect(envelope.envelopeItems[0].documentDataId).toBeTruthy();
};

// --- Test describe blocks ---

test.describe("document editor", () => {
  test("replace PDF on an envelope item", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    const result = await runBasicReplaceFlow(surface);

    await assertBasicReplaceInDatabase({
      surface,
      ...result,
    });
  });

  test("replace PDF deletes fields on out-of-bounds pages", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    const result = await runFieldCleanupReplaceFlow(surface);

    await assertFieldCleanupInDatabase({
      surface,
      ...result,
    });
  });
});
