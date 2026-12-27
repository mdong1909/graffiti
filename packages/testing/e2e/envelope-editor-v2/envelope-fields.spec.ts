import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq } from "drizzle-orm";

import {
  addMyselfAsSigner,
  openDocumentEnvelopeEditor,
  placeFieldOnCanvas,
  reloadEditor,
} from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import { getKonvaElementCountForPage } from "../fixtures/konva";
import { expect, test } from "../fixtures/test";

const getFieldMetaType = (fieldMeta: unknown) => {
  if (!isRecord(fieldMeta)) {
    return null;
  }

  return typeof fieldMeta.type === "string" ? fieldMeta.type : null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

// --- All field types flow ---

const runAllFieldTypesFlow = async (surface: TEnvelopeEditorSurface) => {
  const root = surface.root;

  await addMyselfAsSigner(root);

  await expect(root.locator(".konva-container canvas").first()).toBeVisible();

  await placeFieldOnCanvas(root, "Signature", { x: 120, y: 50 });
  await placeFieldOnCanvas(root, "Email Auto", { x: 120, y: 120 });
  await placeFieldOnCanvas(root, "Name", { x: 120, y: 190 });
  await placeFieldOnCanvas(root, "Initials", { x: 120, y: 260 });
  await placeFieldOnCanvas(root, "Date signed Auto", { x: 120, y: 330 });
  await placeFieldOnCanvas(root, "Text", { x: 120, y: 400 });
  await placeFieldOnCanvas(root, "Checkbox", { x: 120, y: 470 });

  let fieldCount = await getKonvaElementCountForPage(root, 1, ".field-group");
  expect(fieldCount).toBe(7);

  // Reload to verify persistence.
  await reloadEditor(surface);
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
        eq(envelopes.estateId, surface.estateId),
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

  expect(envelope.fields).toHaveLength(7);

  const [recipient] = envelope.recipients;
  const [item] = envelope.envelopeItems;

  expect(recipient.email).toBe(surface.userEmail);
  expect(envelope.fields.every(({ recipientId }) => recipientId === recipient.id)).toBe(true);
  expect(envelope.fields.every(({ envelopeItemId }) => envelopeItemId === item.id)).toBe(true);

  const metaTypes = Object.fromEntries(
    envelope.fields.map((field) => [field.type, getFieldMetaType(field.fieldMeta)]),
  );

  expect(metaTypes).toEqual({
    [FieldType.SIGNATURE]: "signature",
    [FieldType.EMAIL]: "email",
    [FieldType.NAME]: "name",
    [FieldType.INITIALS]: "initials",
    [FieldType.DATE]: "date",
    [FieldType.TEXT]: "text",
    [FieldType.CHECKBOX]: "checkbox",
  });
};

// --- Test describe blocks ---

test.describe("document editor", () => {
  test("place every type of field", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    await runAllFieldTypesFlow(surface);

    await assertAllFieldTypesPersistedInDatabase({
      surface,
    });
  });
});
