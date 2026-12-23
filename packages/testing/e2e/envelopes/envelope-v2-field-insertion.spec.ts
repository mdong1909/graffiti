import { db } from "@db/client";
import { envelopes, fields as fieldsTable } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { DEFAULT_DOCUMENT_DATE_FORMAT } from "@graffiti/shared/constants/date-formats.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { DocumentStatus, FieldType } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { DateTime } from "luxon";

import { apiSeedPendingDocument } from "../fixtures/api-seeds";
import { insertSigningFields } from "../fixtures/envelope-signing";
import { expect, test } from "../fixtures/test";

const PDF_PAGE_SELECTOR = "img[data-page-number]";

test.describe("V2 envelope field insertion during signing", () => {
  test("date fields are auto-inserted when completing a V2 envelope", async ({ page, request }) => {
    const now = DateTime.now().setZone(DEFAULT_DOCUMENT_TIME_ZONE);

    const { envelope, distributeResult } = await apiSeedPendingDocument({
      recipients: [{ email: "signer-date@test.graffiti.test", name: "Date Signer" }],
      fieldsPerRecipient: [
        [
          { type: FieldType.DATE, page: 1, positionX: 5, positionY: 5, width: 5, height: 5 },
          { type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 15, width: 5, height: 5 },
        ],
      ],
    });

    const { token } = distributeResult.recipients[0];

    await page.goto(`/sign/${token}`);

    // wait for PDF to be visible
    await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });

    // Wait for the Konva canvas to be ready.
    const canvas = page.locator(".konva-container canvas").first();
    await expect(canvas).toBeVisible({ timeout: 30_000 });

    // DATE is auto-filled, but SIGNATURE still needs manual interaction.
    await expect(page.getByText("1 Field Remaining").first()).toBeVisible();

    // Set up a signature via the sidebar form.
    await page.getByTestId("signature-pad-dialog-button").click();
    await page.getByRole("tab", { name: "Type" }).click();
    await page.getByTestId("signature-pad-type-input").fill("Signature");
    await page.getByRole("dialog").getByRole("button", { name: "Next" }).click();

    await insertSigningFields(
      page,
      canvas,
      envelope.fields.filter((field) => field.type === FieldType.SIGNATURE),
    );

    await expect(page.getByText("0 Fields Remaining").first()).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Complete" }).click();
    await expect(page.getByRole("heading", { name: "Are you sure?" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Sign" }).click();

    await page.waitForURL(`/sign/${token}/complete`);
    await expect(page.getByText("Document Signed")).toBeVisible();

    // Verify the date field was inserted in the database with the correct format.
    const dateField = assertFound(
      await db.query.fields.findFirst({
        where: and(eq(fieldsTable.envelopeId, envelope.id), eq(fieldsTable.type, FieldType.DATE)),
      }),
      "field",
    );

    expect(dateField.inserted).toBe(true);
    expect(dateField.customText).toBeTruthy();

    // Verify the inserted date is close to now (within 2 minutes).
    const insertedDate = DateTime.fromFormat(dateField.customText, DEFAULT_DOCUMENT_DATE_FORMAT, {
      zone: DEFAULT_DOCUMENT_TIME_ZONE,
    });

    expect(insertedDate.isValid).toBe(true);
    expect(Math.abs(insertedDate.diff(now, "minutes").minutes)).toBeLessThanOrEqual(2);

    // Verify the document reached COMPLETED status.
    await expect(async () => {
      const dbEnvelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, envelope.id),
        }),
        "envelope",
      );

      expect(dbEnvelope.status).toBe(DocumentStatus.COMPLETED);
    }).toPass();
  });

  test("date and email fields are inserted when completing a V2 envelope with multiple field types", async ({
    page,
    request,
  }) => {
    const now = DateTime.now().setZone(DEFAULT_DOCUMENT_TIME_ZONE);

    const recipientEmail = "signer-multi@test.graffiti.test";

    const { envelope, distributeResult } = await apiSeedPendingDocument({
      recipients: [{ email: recipientEmail, name: "Multi Signer" }],
      fieldsPerRecipient: [
        [
          { type: FieldType.DATE, page: 1, positionX: 5, positionY: 5, width: 5, height: 5 },
          { type: FieldType.EMAIL, page: 1, positionX: 5, positionY: 10, width: 5, height: 5 },
          { type: FieldType.NAME, page: 1, positionX: 5, positionY: 15, width: 5, height: 5 },
          {
            type: FieldType.SIGNATURE,
            page: 1,
            positionX: 5,
            positionY: 20,
            width: 5,
            height: 5,
          },
        ],
      ],
    });

    const { token } = distributeResult.recipients[0];

    // Resolve the fields from the envelope for position calculations.
    const fields = envelope.fields;

    await page.goto(`/sign/${token}`);

    // wait for PDF to be visible
    await expect(page.locator(PDF_PAGE_SELECTOR).first()).toBeVisible({ timeout: 30_000 });

    // Wait for the Konva canvas to be ready.
    const canvas = page.locator(".konva-container canvas").first();
    await expect(canvas).toBeVisible({ timeout: 30_000 });

    // DATE and EMAIL fields are auto-filled, so only NAME and SIGNATURE remain.
    await expect(page.getByText("2 Fields Remaining").first()).toBeVisible();

    // Set up a signature via the sidebar form.
    await page.getByTestId("signature-pad-dialog-button").click();
    await page.getByRole("tab", { name: "Type" }).click();
    await page.getByTestId("signature-pad-type-input").fill("Signature");
    await page.getByRole("dialog").getByRole("button", { name: "Next" }).click();

    // Only NAME and SIGNATURE fields need manual interaction (DATE and EMAIL are auto-filled).
    const manualFields = fields.filter(
      (f) => f.type !== FieldType.DATE && f.type !== FieldType.EMAIL,
    );

    await insertSigningFields(page, canvas, manualFields);

    // All fields should now be complete.
    await expect(page.getByText("0 Fields Remaining").first()).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Complete" }).click();
    await expect(page.getByRole("heading", { name: "Are you sure?" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Sign" }).click();

    await page.waitForURL(`/sign/${token}/complete`);
    await expect(page.getByText("Document Signed")).toBeVisible();

    // Verify the date field was auto-inserted with the correct format.
    const dateField = assertFound(
      await db.query.fields.findFirst({
        where: and(eq(fieldsTable.envelopeId, envelope.id), eq(fieldsTable.type, FieldType.DATE)),
      }),
      "field",
    );

    expect(dateField.inserted).toBe(true);
    expect(dateField.customText).toBeTruthy();

    const insertedDate = DateTime.fromFormat(dateField.customText, DEFAULT_DOCUMENT_DATE_FORMAT, {
      zone: DEFAULT_DOCUMENT_TIME_ZONE,
    });

    expect(insertedDate.isValid).toBe(true);
    expect(Math.abs(insertedDate.diff(now, "minutes").minutes)).toBeLessThanOrEqual(2);

    // Verify the email field was inserted with the recipient's email.
    const emailField = assertFound(
      await db.query.fields.findFirst({
        where: and(eq(fieldsTable.envelopeId, envelope.id), eq(fieldsTable.type, FieldType.EMAIL)),
      }),
      "field",
    );

    expect(emailField.inserted).toBe(true);
    expect(emailField.customText).toBe(recipientEmail);

    // Verify all fields are inserted.
    const allFields = await db.query.fields.findMany({
      where: eq(fieldsTable.envelopeId, envelope.id),
    });

    for (const field of allFields) {
      expect(field.inserted).toBe(true);
    }

    // Verify the document reached COMPLETED status.
    await expect(async () => {
      const dbEnvelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, envelope.id),
        }),
        "envelope",
      );

      expect(dbEnvelope.status).toBe(DocumentStatus.COMPLETED);
    }).toPass();
  });
});
