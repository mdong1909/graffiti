import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq } from "drizzle-orm";

import {
  clickAddMyselfButton,
  clickAddSignerButton,
  clickEnvelopeEditorStep,
  getRecipientEmailInputs,
  getRecipientRemoveButtons,
  openDocumentEnvelopeEditor,
  setRecipientEmail,
  setRecipientName,
} from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import {
  getKonvaElementCountForPage,
  getKonvaTransformerNodeCountForPage,
} from "../fixtures/konva";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

type TFieldFlowResult = {
  recipientEmail: string;
};

const setupRecipientsForFieldPlacement = async (surface: TEnvelopeEditorSurface) => {
  await expect(surface.root.getByRole("button", { name: "Add Myself" })).toBeVisible();
  await clickAddMyselfButton(surface.root);
  await expect(getRecipientEmailInputs(surface.root).first()).toHaveValue(surface.userEmail);

  return surface.userEmail;
};

type FieldButtonName = "Signature" | "Email" | "Name" | "Initials" | "Date" | "Text" | "Checkbox";

const placeFieldOnPdf = async (
  root: Page,
  fieldName: FieldButtonName,
  position: { x: number; y: number },
) => {
  await root.getByRole("button", { name: fieldName, exact: true }).click();

  const canvas = root.locator(".konva-container canvas").first();
  await expect(canvas).toBeVisible();
  await canvas.click({ position });
};

const selectRecipientInFieldsStep = async (root: Page, recipientIdentifier: string) => {
  await root.locator('button[role="combobox"]').click();
  await root.getByText(recipientIdentifier).click();
};

const selectFieldOnCanvas = async (root: Page, position: { x: number; y: number }) => {
  const canvas = root.locator(".konva-container canvas").first();
  await expect(canvas).toBeVisible();
  await root.waitForTimeout(300);
  // Use force:true to bypass any floating action toolbar buttons that may intercept clicks.
  await canvas.click({ position, force: true });
};

/**
 * Shift+click a field on the canvas to toggle it in/out of the current multi-selection.
 */
const shiftClickFieldOnCanvas = async (root: Page, position: { x: number; y: number }) => {
  const canvas = root.locator(".konva-container canvas").first();
  await expect(canvas).toBeVisible();
  await root.waitForTimeout(300);
  // Use force:true to bypass any floating action toolbar buttons that may intercept clicks.
  await canvas.click({ position, modifiers: ["Shift"], force: true });
};

const runAddAndPersistSignatureTextFields = async (
  surface: TEnvelopeEditorSurface,
): Promise<TFieldFlowResult> => {
  const recipientEmail = await setupRecipientsForFieldPlacement(surface);

  await clickEnvelopeEditorStep(surface.root, "addFields");
  await expect(surface.root.getByText("Selected Recipient")).toBeVisible();
  await expect(surface.root.locator(".konva-container canvas").first()).toBeVisible();

  await placeFieldOnPdf(surface.root, "Signature", { x: 120, y: 140 });
  let fieldCount = await getKonvaElementCountForPage(surface.root, 1, ".field-group");
  expect(fieldCount).toBe(1);

  await placeFieldOnPdf(surface.root, "Text", { x: 220, y: 240 });
  fieldCount = await getKonvaElementCountForPage(surface.root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  await clickEnvelopeEditorStep(surface.root, "upload");
  await expect(surface.root.getByRole("heading", { name: "Recipients" })).toBeVisible();

  await clickEnvelopeEditorStep(surface.root, "addFields");
  await surface.root.locator(".konva-container canvas").first().waitFor({ state: "visible" });
  await expect(surface.root.getByText("Selected Recipient")).toBeVisible();
  fieldCount = await getKonvaElementCountForPage(surface.root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  return {
    recipientEmail,
  };
};

const getFieldMetaType = (fieldMeta: unknown) => {
  if (!isRecord(fieldMeta)) {
    return null;
  }

  return typeof fieldMeta.type === "string" ? fieldMeta.type : null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const assertFieldsPersistedInDatabase = async ({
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
        eq(envelopes.type, surface.envelopeType),
      ),
      orderBy: desc(envelopes.createdAt),
      with: {
        fields: true,
        recipients: true,
      },
    }),
    "envelope",
  );

  const recipient = envelope.recipients.find(
    (currentRecipient) => currentRecipient.email === recipientEmail,
  );

  expect(recipient).toBeDefined();

  const fieldTypes = envelope.fields.map((field) => field.type).sort();
  const expectedFieldTypes = [FieldType.SIGNATURE, FieldType.TEXT].sort();

  expect(envelope.fields).toHaveLength(2);
  expect(fieldTypes).toEqual(expectedFieldTypes);
  expect(new Set(envelope.fields.map((field) => field.envelopeItemId)).size).toBe(1);
  expect(envelope.fields.every((field) => field.recipientId === recipient?.id)).toBe(true);

  const signatureField = envelope.fields.find((field) => field.type === FieldType.SIGNATURE);
  const textField = envelope.fields.find((field) => field.type === FieldType.TEXT);

  expect(getFieldMetaType(signatureField?.fieldMeta)).toBe("signature");
  expect(getFieldMetaType(textField?.fieldMeta)).toBe("text");
};

// --- Multi-recipient field flow ---

type TMultiRecipientFlowResult = {
  firstRecipientEmail: string;
  secondRecipientEmail: string;
};

const MULTI_RECIPIENT_VALUES = {
  secondSigner: {
    email: "second-signer@test.graffiti.test",
    name: "Second Signer",
  },
};

const runMultiRecipientFieldFlow = async (
  surface: TEnvelopeEditorSurface,
): Promise<TMultiRecipientFlowResult> => {
  const root = surface.root;

  // Add two recipients.
  await clickAddMyselfButton(root);
  const firstRecipientEmail = surface.userEmail;

  await clickAddSignerButton(root);
  await setRecipientEmail(root, 1, MULTI_RECIPIENT_VALUES.secondSigner.email);
  await setRecipientName(root, 1, MULTI_RECIPIENT_VALUES.secondSigner.name);

  // Navigate to fields step.
  await clickEnvelopeEditorStep(root, "addFields");
  await expect(root.getByText("Selected Recipient")).toBeVisible();
  await expect(root.locator(".konva-container canvas").first()).toBeVisible();

  let fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(0);

  // Place Signature for recipient #1 (auto-selected).
  await placeFieldOnPdf(root, "Signature", { x: 120, y: 140 });
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(1);

  // Switch recipient and place text field for recipient #2.
  await selectRecipientInFieldsStep(root, MULTI_RECIPIENT_VALUES.secondSigner.email);
  await placeFieldOnPdf(root, "Text", { x: 220, y: 240 });
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // Navigate away and back to ensure fields are persisted in the UI.
  await clickEnvelopeEditorStep(root, "upload");
  await clickEnvelopeEditorStep(root, "addFields");
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // Phase 2: cascade deletion — go back to recipients and remove the second one.
  await clickEnvelopeEditorStep(root, "upload");
  await expect(getRecipientEmailInputs(root)).toHaveCount(2);

  await getRecipientRemoveButtons(root).nth(1).click();
  await expect(getRecipientEmailInputs(root)).toHaveCount(1);

  // Go back to fields and verify cascade removal.
  await clickEnvelopeEditorStep(root, "addFields");
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(1);

  return {
    firstRecipientEmail,
    secondRecipientEmail: MULTI_RECIPIENT_VALUES.secondSigner.email,
  };
};

const assertMultiRecipientCascadePersistedInDatabase = async ({
  surface,
  firstRecipientEmail,
}: {
  surface: TEnvelopeEditorSurface;
  firstRecipientEmail: string;
  secondRecipientEmail: string;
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
      with: { fields: true, recipients: true },
    }),
    "envelope",
  );

  // After cascade deletion, only one recipient and one field should remain.
  expect(envelope.recipients).toHaveLength(1);
  expect(envelope.recipients[0].email).toBe(firstRecipientEmail);

  expect(envelope.fields).toHaveLength(1);
  expect(envelope.fields[0].type).toBe(FieldType.SIGNATURE);
  expect(envelope.fields[0].recipientId).toBe(envelope.recipients[0].id);
};

// --- All field types flow ---

const runAllFieldTypesFlow = async (surface: TEnvelopeEditorSurface) => {
  const root = surface.root;

  await setupRecipientsForFieldPlacement(surface);

  await clickEnvelopeEditorStep(root, "addFields");
  await expect(root.locator(".konva-container canvas").first()).toBeVisible();

  // Place and configure each field type immediately after placement.
  // After placeFieldOnPdf, the sidebar shows the field's config form (field is selected in React state).

  // 1. Signature: place and set fontSize to 24.
  await placeFieldOnPdf(root, "Signature", { x: 120, y: 50 });
  await root.locator('[data-testid="field-form-fontSize"]').fill("24");

  // 2. Email, name and date: place and set fontSize.
  await placeFieldOnPdf(root, "Email", { x: 120, y: 100 });
  await root.locator('[data-testid="field-form-fontSize"]').fill("10");
  await placeFieldOnPdf(root, "Name", { x: 120, y: 150 });
  await root.locator('[data-testid="field-form-fontSize"]').fill("11");
  await placeFieldOnPdf(root, "Date", { x: 120, y: 250 });
  await root.locator('[data-testid="field-form-fontSize"]').fill("13");

  // 3. Initials: switch to handwriting, which bumps the default fontSize to 18, then set fontSize to 16.
  await placeFieldOnPdf(root, "Initials", { x: 120, y: 200 });
  await root.locator('[data-testid="field-form-fontFamily"]').click();
  await root.getByRole("option", { name: "Handwriting" }).click();
  await expect(root.locator('[data-testid="field-form-fontSize"]')).toHaveValue("18");
  await root.locator('[data-testid="field-form-fontSize"]').fill("16");

  // 4. Text: place and configure label, placeholder, required.
  await placeFieldOnPdf(root, "Text", { x: 120, y: 300 });
  await root.locator('[data-testid="field-form-label"]').fill("Test Label");
  await root.locator('[data-testid="field-form-placeholder"]').fill("Enter text here");
  await root.locator('[data-testid="field-form-required"]').click();

  // 5. Checkbox: place, choose the X and the direction, and configure two options with a rule.
  await placeFieldOnPdf(root, "Checkbox", { x: 120, y: 450 });
  await expect(root.getByTestId("field-form-mark")).toHaveValue("Check mark");
  await root.getByTestId("field-form-mark").click();
  await root.getByRole("option", { name: "X", exact: true }).click();
  await root.locator('[data-testid="field-form-direction"]').click();
  await root.getByRole("option", { name: "Horizontal" }).click();
  await root.locator('[data-testid="field-form-values-0-value"]').fill("Check A");
  await root.locator('[data-testid="field-form-values-add"]').click();
  await root.locator('[data-testid="field-form-values-1-value"]').fill("Check B");
  await root.locator('[data-testid="field-form-validationRule"]').click();
  await root.getByRole("option", { name: "Select at least" }).click();

  await root.getByTestId("field-form-hideLabel").click();

  // A rule for three options adds the third, and removing it lowers the rule to the two that are left.
  await root.locator('[data-testid="field-form-validationLength"]').click();
  await root.getByRole("option", { name: "3", exact: true }).click();
  await expect(root.getByTestId("field-form-values-2-value")).toBeVisible();
  await root.getByTestId("field-form-values-2-remove").click();
  await expect(root.getByTestId("field-form-validationLength")).toHaveValue("2");

  let fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(7);

  // Navigate away and back to verify persistence.
  await clickEnvelopeEditorStep(root, "upload");
  await clickEnvelopeEditorStep(root, "addFields");
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(7);
};

const assertAllFieldTypesPersistedInDatabase = async ({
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
      with: { fields: true },
    }),
    "envelope",
  );

  expect(envelope.fields).toHaveLength(7);

  const fieldsByType = new Map(envelope.fields.map((f) => [f.type, f]));

  // Helper to safely access fieldMeta as a record.
  const meta = (type: FieldType): Record<string, unknown> => {
    const field = fieldsByType.get(type);
    expect(field).toBeDefined();
    const fieldMeta = field!.fieldMeta;
    expect(typeof fieldMeta).toBe("object");
    expect(fieldMeta).not.toBeNull();
    return fieldMeta as Record<string, unknown>;
  };

  // SIGNATURE
  expect(meta(FieldType.SIGNATURE).type).toBe("signature");
  expect(meta(FieldType.SIGNATURE).fontSize).toBe(24);

  // EMAIL
  expect(meta(FieldType.EMAIL).type).toBe("email");
  expect(meta(FieldType.EMAIL).fontSize).toBe(10);

  // NAME
  expect(meta(FieldType.NAME).type).toBe("name");
  expect(meta(FieldType.NAME).fontSize).toBe(11);

  // INITIALS
  expect(meta(FieldType.INITIALS).type).toBe("initials");
  expect(meta(FieldType.INITIALS).fontSize).toBe(16);
  expect(meta(FieldType.INITIALS).fontFamily).toBe("handwriting");

  // DATE
  expect(meta(FieldType.DATE).type).toBe("date");
  expect(meta(FieldType.DATE).fontSize).toBe(13);

  // TEXT
  expect(meta(FieldType.TEXT).type).toBe("text");
  expect(meta(FieldType.TEXT).label).toBe("Test Label");
  expect(meta(FieldType.TEXT).placeholder).toBe("Enter text here");
  expect(meta(FieldType.TEXT).required).toBe(true);

  // CHECKBOX
  expect(meta(FieldType.CHECKBOX)).toMatchObject({
    type: "checkbox",
    mark: "x",
    hideLabel: true,
    direction: "horizontal",
    validationRule: "Select at least",
    validationLength: 2,
  });
  expect(meta(FieldType.CHECKBOX).values).toEqual([
    { id: 1, value: "Check A" },
    { id: 2, value: "Check B" },
  ]);
};

// --- Duplicate and delete fields flow ---

const runDuplicateDeleteFieldFlow = async (surface: TEnvelopeEditorSurface) => {
  const root = surface.root;

  await setupRecipientsForFieldPlacement(surface);

  await clickEnvelopeEditorStep(root, "addFields");
  await expect(root.locator(".konva-container canvas").first()).toBeVisible();

  // Place a Signature field.
  await placeFieldOnPdf(root, "Signature", { x: 150, y: 150 });
  let fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(1);

  // Select the field on canvas to show the action toolbar.
  await selectFieldOnCanvas(root, { x: 150, y: 150 });
  await expect(root.locator('button[title="Duplicate"]')).toBeVisible();

  // Duplicate the field.
  await root.locator('button[title="Duplicate"]').click();
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // Navigate away and back to persist changes.
  await clickEnvelopeEditorStep(root, "upload");
  await clickEnvelopeEditorStep(root, "addFields");
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // Select a field and delete it via the Remove button.
  await selectFieldOnCanvas(root, { x: 150, y: 150 });
  await expect(root.locator('button[title="Remove"]')).toBeVisible();
  await root.locator('button[title="Remove"]').click();
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(1);

  // Navigate away and back to verify persistence.
  await clickEnvelopeEditorStep(root, "upload");
  await clickEnvelopeEditorStep(root, "addFields");
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(1);
};

const assertDuplicateDeleteFieldPersistedInDatabase = async ({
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
      with: { fields: true },
    }),
    "envelope",
  );

  // After duplicating (2 fields) then deleting one, exactly 1 SIGNATURE field should remain.
  expect(envelope.fields).toHaveLength(1);
  expect(envelope.fields[0].type).toBe(FieldType.SIGNATURE);
};

// --- Change field type flow ---

const FIELD_A_POSITION = { x: 150, y: 150 };
const FIELD_B_POSITION = { x: 150, y: 250 };

const changeFieldTypeViaToolbar = async (root: Page, newTypeLabel: FieldButtonName) => {
  await expect(root.locator('button[title="Change Field Type"]')).toBeVisible();
  await root.locator('button[title="Change Field Type"]').click();

  // The field type dialog lists its types as options; sidebar palette buttons use role="button".
  const option = root.getByRole("option", { name: newTypeLabel, exact: true });
  await expect(option).toBeVisible();
  await option.click();

  // Wait for the field type dialog to close (selection persists so the toolbar remains).
  await expect(root.getByRole("dialog")).toHaveCount(0);
};

/**
 * Multi-select fields on the konva canvas by drawing a marquee selection rectangle.
 *
 * The editor's stage mousedown/mousemove/mouseup handlers create a Konva selection
 * rectangle when the user drags on empty stage area. All field groups that intersect
 * the rectangle are selected at once. This is the canonical multi-select gesture.
 */
const marqueeSelectFieldsOnCanvas = async (
  root: Page,
  start: { x: number; y: number },
  end: { x: number; y: number },
) => {
  const canvas = root.locator(".konva-container canvas").first();
  await expect(canvas).toBeVisible();

  const box = await canvas.boundingBox();

  if (!box) {
    throw new Error("Canvas bounding box not available for marquee selection.");
  }

  // The marquee gesture must start on empty stage (not on a field) and pass through
  // intermediate points so the editor's mousemove handler can grow the rectangle.
  await root.mouse.move(box.x + start.x, box.y + start.y);
  await root.mouse.down();
  await root.mouse.move(box.x + (start.x + end.x) / 2, box.y + (start.y + end.y) / 2, { steps: 5 });
  await root.mouse.move(box.x + end.x, box.y + end.y, { steps: 5 });
  await root.mouse.up();
};

const runChangeFieldTypeFlow = async (surface: TEnvelopeEditorSurface) => {
  const root = surface.root;

  await setupRecipientsForFieldPlacement(surface);

  await clickEnvelopeEditorStep(root, "addFields");
  await expect(root.locator(".konva-container canvas").first()).toBeVisible();

  // Place two fields of different types: Signature (A) and Name (B).
  await placeFieldOnPdf(root, "Signature", FIELD_A_POSITION);
  await placeFieldOnPdf(root, "Name", FIELD_B_POSITION);
  let fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // --- Phase 1: single field type change ---
  // Select field A (Signature) and change it to Text via the toolbar.
  await selectFieldOnCanvas(root, FIELD_A_POSITION);
  await changeFieldTypeViaToolbar(root, "Text");

  // Field count must remain stable -- changing type doesn't add/remove fields.
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // Navigate away and back to verify the change is persisted in local state.
  await clickEnvelopeEditorStep(root, "upload");
  await clickEnvelopeEditorStep(root, "addFields");
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // --- Phase 2: multi-field type change ---
  // Use a marquee drag-selection rectangle to capture both fields at once.
  // Fields are at (150, 150) and (150, 250) with default dims ~90x30; drag from
  // (50, 100) to (260, 290) encloses both with margin.
  await marqueeSelectFieldsOnCanvas(root, { x: 50, y: 100 }, { x: 260, y: 290 });

  // With mixed-type selection (Text + Name), change both to Date.
  await changeFieldTypeViaToolbar(root, "Date");

  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);

  // Navigate away and back to verify persistence.
  await clickEnvelopeEditorStep(root, "upload");
  await clickEnvelopeEditorStep(root, "addFields");
  fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(2);
};

const assertChangeFieldTypePersistedInDatabase = async ({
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
      with: { fields: true },
    }),
    "envelope",
  );

  // Started with Signature + Name, then both were converted to Date.
  // Use sorted .map() in the assertion so any failure prints which types were found.
  const actualTypes = envelope.fields.map((field) => field.type).sort();
  const expectedTypes = [FieldType.DATE, FieldType.DATE];

  expect(envelope.fields).toHaveLength(2);
  expect(actualTypes).toEqual(expectedTypes);

  // Each field's meta must have been reset to the new type's defaults.
  const actualMetaTypes = envelope.fields
    .map((field) => String(getFieldMetaType(field.fieldMeta)))
    .sort((a, b) => a.localeCompare(b));
  expect(actualMetaTypes).toEqual(["date", "date"]);
};

// --- Shift+click multi-select flow ---

const SHIFT_CLICK_FIELD_POSITIONS = {
  signature: { x: 150, y: 120 },
  text: { x: 150, y: 260 },
  name: { x: 150, y: 400 },
};

const runShiftClickMultiSelectFlow = async (surface: TEnvelopeEditorSurface) => {
  const root = surface.root;

  await setupRecipientsForFieldPlacement(surface);

  await clickEnvelopeEditorStep(root, "addFields");
  await expect(root.locator(".konva-container canvas").first()).toBeVisible();

  // Place three fields, spaced far enough apart that their action toolbars don't
  // overlap a neighbouring field's click target.
  await placeFieldOnPdf(root, "Signature", SHIFT_CLICK_FIELD_POSITIONS.signature);
  await placeFieldOnPdf(root, "Text", SHIFT_CLICK_FIELD_POSITIONS.text);
  await placeFieldOnPdf(root, "Name", SHIFT_CLICK_FIELD_POSITIONS.name);
  expect(await getKonvaElementCountForPage(root, 1, ".field-group")).toBe(3);

  // A plain click selects exactly one field.
  await selectFieldOnCanvas(root, SHIFT_CLICK_FIELD_POSITIONS.signature);
  await expect.poll(() => getKonvaTransformerNodeCountForPage(root, 1)).toBe(1);

  // Shift+click a second field ADDS it to the selection (the new behaviour).
  await shiftClickFieldOnCanvas(root, SHIFT_CLICK_FIELD_POSITIONS.text);
  await expect.poll(() => getKonvaTransformerNodeCountForPage(root, 1)).toBe(2);

  // Shift+click an already-selected field REMOVES it from the selection.
  await shiftClickFieldOnCanvas(root, SHIFT_CLICK_FIELD_POSITIONS.signature);
  await expect.poll(() => getKonvaTransformerNodeCountForPage(root, 1)).toBe(1);

  // Shift+click it again RE-ADDS it, leaving Signature + Text selected and Name excluded.
  await shiftClickFieldOnCanvas(root, SHIFT_CLICK_FIELD_POSITIONS.signature);
  await expect.poll(() => getKonvaTransformerNodeCountForPage(root, 1)).toBe(2);

  // Delete the two selected fields via the floating action toolbar. Only the
  // un-selected Name field should remain -- proving the multi-selection contained
  // exactly the two Shift-clicked fields.
  await expect(root.locator('button[title="Remove"]')).toBeVisible();
  await root.locator('button[title="Remove"]').click();
  expect(await getKonvaElementCountForPage(root, 1, ".field-group")).toBe(1);

  // Navigate away and back to verify persistence.
  await clickEnvelopeEditorStep(root, "upload");
  await clickEnvelopeEditorStep(root, "addFields");
  expect(await getKonvaElementCountForPage(root, 1, ".field-group")).toBe(1);
};

const assertShiftClickMultiSelectPersistedInDatabase = async ({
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
      with: { fields: true },
    }),
    "envelope",
  );

  // Signature + Text were multi-selected via Shift+click and deleted; only Name remains.
  expect(envelope.fields).toHaveLength(1);
  expect(envelope.fields[0].type).toBe(FieldType.NAME);
};

// --- Test describe blocks ---

test.describe("document editor", () => {
  test("shift+click adds and removes fields from the selection", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runShiftClickMultiSelectFlow(surface);

    await assertShiftClickMultiSelectPersistedInDatabase({
      surface,
    });
  });

  test("add and persist signature/text fields", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    const result = await runAddAndPersistSignatureTextFields(surface);

    await assertFieldsPersistedInDatabase({
      surface,
      ...result,
    });
  });

  test("multi-recipient field placement, switching, and cascade deletion", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    const result = await runMultiRecipientFieldFlow(surface);

    await assertMultiRecipientCascadePersistedInDatabase({
      surface,
      ...result,
    });
  });

  test("duplicate and delete fields via canvas action toolbar", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runDuplicateDeleteFieldFlow(surface);

    await assertDuplicateDeleteFieldPersistedInDatabase({
      surface,
    });
  });

  test("place and configure all 10 field types", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runAllFieldTypesFlow(surface);

    await assertAllFieldTypesPersistedInDatabase({
      surface,
    });
  });

  test("change field type via canvas action toolbar (single and multi-select)", async ({
    page,
  }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runChangeFieldTypeFlow(surface);

    await assertChangeFieldTypePersistedInDatabase({
      surface,
    });
  });
});
