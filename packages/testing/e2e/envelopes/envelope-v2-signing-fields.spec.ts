import { FieldType } from "@graffiti/shared/records/enums.ts";

import {
  apiCreateEnvelopeItem,
  apiCreateFields,
  apiDistributeEnvelope,
  apiGetEnvelope,
  apiSeedDraftDocument,
  apiSeedPendingDocument,
} from "../fixtures/api-seeds";
import type { TGetEnvelopeResponse } from "../fixtures/api-seeds";
import {
  clickSigningField,
  completeSigning,
  expectFieldsInDatabase,
  expectFieldsRemaining,
  getCompleteButton,
  getNextFieldButton,
  hoverSigningField,
  openSigningPage,
  setupTypedSignature,
} from "../fixtures/envelope-signing";
import {
  clickKonvaFieldOption,
  getKonvaFieldBackground,
  getKonvaFieldTextForPage,
} from "../fixtures/konva";
import { expect, test } from "../fixtures/test";

const FIELD_SIZE = { width: 20, height: 5 };

const SIGNATURE_FIELD = {
  type: FieldType.SIGNATURE,
  page: 1,
  positionX: 60,
  positionY: 5,
  ...FIELD_SIZE,
};

const checkboxField = (positionY: number, fieldMeta: Record<string, unknown> = {}) => ({
  type: FieldType.CHECKBOX,
  page: 1,
  positionX: 5,
  positionY,
  ...FIELD_SIZE,
  fieldMeta: {
    type: "checkbox",
    required: true,
    values: [
      { id: 1, value: "One" },
      { id: 2, value: "Two" },
    ],
    ...fieldMeta,
  },
});

const textField = (positionY: number) => ({
  type: FieldType.TEXT,
  page: 1,
  positionX: 5,
  positionY,
  ...FIELD_SIZE,
  fieldMeta: { type: "text", required: true },
});

/** The checkbox fields from the top of the page down. */
const findCheckboxes = (fields: TGetEnvelopeResponse["fields"]) =>
  fields
    .filter((field) => field.type === FieldType.CHECKBOX)
    .toSorted((a, b) => Number(a.positionY) - Number(b.positionY));

test.describe("V2 envelope fields during signing", () => {
  test("the count of fields left follows checkbox rules, which are explained", async ({
    page,
    request,
  }) => {
    const { envelope, distributeResult } = await apiSeedPendingDocument({
      recipients: [{ email: "signer-checkbox-rules@test.graffiti.test", name: "Checkbox Signer" }],
      fieldsPerRecipient: [
        [
          SIGNATURE_FIELD,
          checkboxField(10, { validationRule: "Select at least", validationLength: 2 }),
          checkboxField(45, {
            required: false,
            validationRule: "Select exactly",
            validationLength: 1,
          }),
        ],
      ],
    });

    const { token } = distributeResult.recipients[0];
    const [required, optional] = findCheckboxes(envelope.fields);
    const [signatureField] = envelope.fields.filter(({ type }) => type === FieldType.SIGNATURE);

    const canvas = await openSigningPage(page, `/sign/${token}`);

    // The optional checkbox is not counted while untouched.
    await expectFieldsRemaining(page, 2);

    await setupTypedSignature(page, "Jane Signer");
    await clickSigningField(canvas, signatureField);
    await expectFieldsInDatabase([{ fieldId: signatureField.id, inserted: true }]);
    await expectFieldsRemaining(page, 1);
    expect(await getKonvaFieldTextForPage(page, 1, signatureField.id)).toBe("Jane Signer");

    // Removing the signature clears it from the canvas without a refresh.
    await clickSigningField(canvas, signatureField);
    await expectFieldsInDatabase([{ fieldId: signatureField.id, inserted: false }]);
    await expect
      .poll(async () => await getKonvaFieldTextForPage(page, 1, signatureField.id))
      .toBe("Signature");

    await clickSigningField(canvas, signatureField);
    await expectFieldsInDatabase([{ fieldId: signatureField.id, inserted: true }]);

    // One tick is stored, but the rule needs two.
    await clickKonvaFieldOption(page, 1, required.id, 0);
    await expectFieldsInDatabase([{ fieldId: required.id, inserted: true, customText: "[0]" }]);
    await expectFieldsRemaining(page, 1);
    await expect(getCompleteButton(page)).toHaveCount(0);
    await getNextFieldButton(page).click();
    await expect(page.getByText("Select at least 2 options")).toBeVisible();

    await clickKonvaFieldOption(page, 1, required.id, 1);
    await expectFieldsInDatabase([{ fieldId: required.id, inserted: true, customText: "[0,1]" }]);
    await expectFieldsRemaining(page, 0);
    await expect(getCompleteButton(page)).toBeVisible();

    // The rule of an optional checkbox applies once anything is ticked.
    await clickKonvaFieldOption(page, 1, optional.id, 0);
    await clickKonvaFieldOption(page, 1, optional.id, 1);
    await expectFieldsInDatabase([{ fieldId: optional.id, inserted: true, customText: "[0,1]" }]);
    await expectFieldsRemaining(page, 1);
    await getNextFieldButton(page).click();
    await expect(page.getByText("Select exactly 1 option")).toBeVisible();

    await clickKonvaFieldOption(page, 1, optional.id, 1);
    await expectFieldsInDatabase([{ fieldId: optional.id, inserted: true, customText: "[0]" }]);
    await expectFieldsRemaining(page, 0);

    await completeSigning(page);
    await page.waitForURL(`/sign/${token}/complete`);
    await expect(page.getByText("Document Signed")).toBeVisible();
  });

  test("a redrawn field keeps its hover tint and leaves the other fields alone", async ({
    page,
    request,
  }) => {
    const { envelope, distributeResult } = await apiSeedPendingDocument({
      recipients: [{ email: "signer-redraw@test.graffiti.test", name: "Redraw Signer" }],
      fieldsPerRecipient: [[SIGNATURE_FIELD, checkboxField(10), checkboxField(30)]],
    });

    const { token } = distributeResult.recipients[0];

    const [checkboxA, checkboxB] = findCheckboxes(envelope.fields);

    const canvas = await openSigningPage(page, `/sign/${token}`);

    const restingBackground = await getKonvaFieldBackground(page, 1, checkboxA.id);

    await hoverSigningField(canvas, checkboxA);
    await expect
      .poll(async () => (await getKonvaFieldBackground(page, 1, checkboxA.id))?.fill)
      .not.toBe(restingBackground?.fill);

    // Ticking redraws the field under the pointer, which has not moved.
    await clickKonvaFieldOption(page, 1, checkboxA.id, 0);
    await expectFieldsInDatabase([{ fieldId: checkboxA.id, inserted: true, customText: "[0]" }]);
    await expect
      .poll(async () => (await getKonvaFieldBackground(page, 1, checkboxA.id))?.rectId)
      .not.toBe(restingBackground?.rectId);

    const redrawnBackground = await getKonvaFieldBackground(page, 1, checkboxA.id);

    expect(redrawnBackground?.fill).not.toBe(restingBackground?.fill);
    expect(redrawnBackground?.mouseEnterListenerCount).toBe(1);

    // The tint goes once the pointer leaves the field.
    await hoverSigningField(canvas, checkboxB);
    await expect
      .poll(async () => (await getKonvaFieldBackground(page, 1, checkboxA.id))?.fill)
      .toBe(restingBackground?.fill);

    // While pending fields are pointed out, a change to one field does not redraw the rest.
    await getNextFieldButton(page).click();
    await expect(page.getByText("Click to insert field")).toBeVisible();

    const otherBackground = await getKonvaFieldBackground(page, 1, checkboxB.id);

    await clickKonvaFieldOption(page, 1, checkboxA.id, 1);
    await expectFieldsInDatabase([{ fieldId: checkboxA.id, inserted: true, customText: "[0,1]" }]);
    await expect
      .poll(async () => (await getKonvaFieldBackground(page, 1, checkboxA.id))?.rectId)
      .not.toBe(redrawnBackground?.rectId);

    expect((await getKonvaFieldBackground(page, 1, checkboxB.id))?.rectId).toBe(
      otherBackground?.rectId,
    );
  });

  test.describe("with custom field CSS", () => {
    // The signing page reads field colours from CSS, so the CSS is added to the page
    // directly. The page's Content Security Policy blocks inline styles, so it is
    // bypassed here.
    test.use({ bypassCSP: true });

    test("custom field colours switch off the hover tint", async ({ page, request }) => {
      await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent = ".field--FieldRootContainer { border: 2px solid rgb(255, 0, 0); }";
          document.head.append(style);
        });
      });

      const { envelope, distributeResult } = await apiSeedPendingDocument({
        recipients: [
          { email: "signer-custom-colours@test.graffiti.test", name: "Custom Colours Signer" },
        ],
        fieldsPerRecipient: [[SIGNATURE_FIELD, checkboxField(10)]],
      });

      const [checkbox] = findCheckboxes(envelope.fields);

      const canvas = await openSigningPage(page, `/sign/${distributeResult.recipients[0].token}`);

      const restingBackground = await getKonvaFieldBackground(page, 1, checkbox.id);

      expect(restingBackground?.stroke).toBe("rgb(255, 0, 0)");

      await hoverSigningField(canvas, checkbox);

      // The tint fades in over 0.3s when it is on.
      await page.waitForTimeout(500);

      expect((await getKonvaFieldBackground(page, 1, checkbox.id))?.fill).toBe(
        restingBackground?.fill,
      );
    });
  });

  test("document tabs count the fields left in each file", async ({ page }) => {
    const { envelope, api } = await apiSeedDraftDocument({
      recipients: [{ email: "signer-tabs@test.graffiti.test", name: "Tab Signer" }],
      fieldsPerRecipient: [[SIGNATURE_FIELD, textField(20)]],
    });

    await apiCreateEnvelopeItem(api, envelope.id, "second-document.pdf");

    const [firstItem, secondItem] = (await apiGetEnvelope(api, envelope.id)).envelopeItems;

    await apiCreateFields(
      api,
      envelope.id,
      [20, 40, 60].map((positionY) => ({
        ...textField(positionY),
        recipientId: envelope.recipients[0].id,
        envelopeItemId: secondItem.id,
      })),
    );

    const { recipients } = await apiDistributeEnvelope(api, envelope.id);
    const { fields } = await apiGetEnvelope(api, envelope.id);
    const [firstText] = fields.filter(
      ({ type, envelopeItemId }) => type === FieldType.TEXT && envelopeItemId === firstItem.id,
    );

    const canvas = await openSigningPage(page, `/sign/${recipients[0].token}`);

    const firstTab = page.getByTitle(firstItem.title);
    const secondTab = page.getByTitle(secondItem.title);

    await expect(firstTab).toContainText("2 Fields");
    await expect(secondTab).toContainText("3 Fields");

    await clickSigningField(canvas, firstText);
    await page.getByRole("dialog").locator("textarea").fill("Acme Inc");
    await page.getByRole("button", { name: "Enter" }).click();

    await expect(firstTab).toContainText("1 Field");
    await expect(secondTab).toContainText("3 Fields");
  });
});
