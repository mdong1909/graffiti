import { db } from "@db/client";
import { documentAuditLogs, envelopes } from "@db/schema/index";
import { seedDraftDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { DocumentStatus, EnvelopeType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, ne } from "drizzle-orm";

import { apiSeedPendingDocument } from "../fixtures/api-seeds";
import { apiSignin } from "../fixtures/authentication";
import {
  clickAddMyselfButton,
  clickEnvelopeEditorStep,
  getRecipientEmailInputs,
  openDocumentEnvelopeEditor,
} from "../fixtures/envelope-editor";
import { expectStatusTextToBeVisible } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

/**
 * Place a field on the PDF canvas in the envelope editor.
 */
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

/**
 * Create a PENDING envelope with a single SIGNER recipient and a SIGNATURE
 * field, then distribute it.
 *
 * Returns the envelope ID, recipient email, team URL, and user info for navigation.
 */
const createPendingEnvelopeViaApi = async () => {
  const recipientEmail = `resend-${Date.now()}@test.graffiti.test`;

  const { user, team, envelope } = await apiSeedPendingDocument({
    title: `E2E Resend Test ${Date.now()}`,
    recipients: [{ email: recipientEmail, name: "Resend Test Signer", role: RecipientRole.SIGNER }],
  });

  return {
    user,
    team,
    envelopeId: envelope.id,
    recipientEmail,
  };
};

test.describe("document editor", () => {
  test("send document via email", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);

    // Add the current user as a recipient via the UI.
    await clickAddMyselfButton(surface.root);
    await expect(getRecipientEmailInputs(surface.root).first()).toHaveValue(surface.userEmail);

    // Navigate to the add fields step and place a signature field.
    await clickEnvelopeEditorStep(surface.root, "addFields");
    await expect(surface.root.getByText("Selected Recipient")).toBeVisible();
    await expect(surface.root.locator(".konva-container canvas").first()).toBeVisible();

    await placeFieldOnPdf(surface.root, "Signature", { x: 120, y: 140 });
    await expect(surface.root.getByText("1 Field")).toBeVisible();

    // Navigate back to the recipients step so the sidebar actions are available.
    await clickEnvelopeEditorStep(surface.root, "upload");

    // Click the "Send Document" sidebar action.
    await page.locator('button[title="Send Envelope"]').click();

    // The distribute dialog should appear.
    await expect(page.getByRole("heading", { name: "Send Document" })).toBeVisible();

    // Click Send.
    await page.getByRole("dialog").getByRole("button", { name: "Send", exact: true }).click();

    // Sending opens the document's page.
    await expect(page).toHaveURL((url) =>
      url.pathname.endsWith(`/esignature/${surface.envelopeId}`),
    );

    // Assert the document status was changed in the database.
    const updatedEnvelope = assertFound(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, surface.envelopeId),
      }),
      "envelope",
    );

    expect(updatedEnvelope.status).toBe(DocumentStatus.PENDING);
  });

  test("send document shows validation when signers lack signature fields", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);

    // Add the current user as a SIGNER recipient via the UI — but do NOT place any fields.
    await clickAddMyselfButton(surface.root);
    await expect(getRecipientEmailInputs(surface.root).first()).toHaveValue(surface.userEmail);

    // Click the "Send Document" sidebar action without placing signature fields.
    await page.locator('button[title="Send Envelope"]').click();

    // The distribute dialog should appear.
    await expect(page.getByRole("heading", { name: "Send Document" })).toBeVisible();

    // The validation warning should be shown instead of the send form.
    await expect(
      page.getByText("The following signers are missing signature fields"),
    ).toBeVisible();

    // The "Send" button should not be visible since we're in validation mode.
    await expect(page.getByRole("button", { name: "Send", exact: true })).not.toBeVisible();

    // Close the dialog.
    await page.keyboard.press("Escape");

    // The dialog should be closed.
    await expect(
      page.getByText("The following signers are missing signature fields"),
    ).not.toBeVisible();
  });

  test("resend document sends reminder", async ({ page }) => {
    const { user, envelopeId, recipientEmail } = await createPendingEnvelopeViaApi();

    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/esignature/${envelopeId}/edit`,
    });

    // Click the "Resend Document" sidebar action.
    await page.locator('button[title="Resend Envelope"]').click();

    // The redistribute dialog should appear.
    await expect(page.getByRole("heading", { name: "Resend Document" })).toBeVisible();

    // The unsigned recipient should be listed.
    await expect(page.getByText(recipientEmail)).toBeVisible();

    // Select the recipient checkbox.
    await page.getByRole("dialog").getByRole("checkbox").first().click();

    // Click "Send reminder".
    await page.getByRole("button", { name: "Send reminder" }).click();

    // The dialog says the reminder went.
    await expectStatusTextToBeVisible(page, "Envelope resent");

    // Verify a resend audit log entry was created in the database.
    const auditLog = await db.query.documentAuditLogs.findFirst({
      where: and(
        eq(documentAuditLogs.envelopeId, envelopeId),
        eq(documentAuditLogs.type, "EMAIL_SENT"),
      ),
      orderBy: desc(documentAuditLogs.createdAt),
    });

    expect(auditLog).not.toBeUndefined();
    expect((auditLog!.data as Record<string, unknown>).isResending).toBe(true);
    expect((auditLog!.data as Record<string, unknown>).recipientEmail).toBe(recipientEmail);
  });

  test("duplicate document", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);

    // Click the "Duplicate Document" sidebar action.
    await page.locator('button[title="Duplicate Envelope"]').click();

    // The duplicate dialog should appear.
    await expect(page.getByRole("heading", { name: "Duplicate Document" })).toBeVisible();

    // Click "Duplicate".
    await page.getByRole("dialog").getByRole("button", { name: "Duplicate", exact: true }).click();

    // The page should have navigated to the new document's edit page.
    await expect(page).toHaveURL(
      (url) => url.pathname.endsWith("/edit") && !url.pathname.includes(surface.envelopeId),
    );

    // Verify a new envelope was created in the database.
    const foundEnvelopes = await db.query.envelopes.findMany({
      where: and(
        eq(envelopes.userId, surface.userId),
        eq(envelopes.teamId, surface.teamId),
        eq(envelopes.type, "DOCUMENT"),
      ),
    });

    // Should have original + duplicate.
    expect(foundEnvelopes.length).toBeGreaterThanOrEqual(2);
  });

  test("duplicate document without recipients excludes recipients and fields", async ({ page }) => {
    const { user, team } = await seedUser();

    // Seed a draft document that has a recipient with a field.
    const document = await seedDraftDocument(user, team.id, ["signer@test.graffiti.test"], {
      key: `dup-exclude-recipients-${Date.now()}`,
    });

    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/esignature/${document.id}/edit`,
    });

    await expect(page.getByRole("heading", { name: "Document", exact: true })).toBeVisible();

    // Open the duplicate dialog.
    await page.locator('button[title="Duplicate Envelope"]').click();
    await expect(page.getByRole("heading", { name: "Duplicate Document" })).toBeVisible();

    // Uncheck "Include Recipients" — this also disables and unchecks "Include Fields".
    await page.getByLabel("Include Recipients").click();
    await expect(page.getByLabel("Include Fields")).toBeDisabled();

    // Duplicate.
    await page.getByRole("dialog").getByRole("button", { name: "Duplicate", exact: true }).click();
    await expect(page).toHaveURL(
      (url) => url.pathname.endsWith("/edit") && !url.pathname.includes(document.id),
    );

    // The duplicate should have neither recipients nor fields.
    const duplicate = assertFound(
      await db.query.envelopes.findFirst({
        where: and(
          eq(envelopes.teamId, team.id),
          eq(envelopes.type, EnvelopeType.DOCUMENT),
          ne(envelopes.id, document.id),
        ),
        orderBy: desc(envelopes.createdAt),
        with: { recipients: true, fields: true },
      }),
      "envelope",
    );

    expect(duplicate.recipients).toHaveLength(0);
    expect(duplicate.fields).toHaveLength(0);
  });

  test("duplicate document without fields keeps recipients but excludes fields", async ({
    page,
  }) => {
    const { user, team } = await seedUser();

    // Seed a draft document that has a recipient with a field.
    const document = await seedDraftDocument(user, team.id, ["signer@test.graffiti.test"], {
      key: `dup-exclude-fields-${Date.now()}`,
    });

    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/esignature/${document.id}/edit`,
    });

    await expect(page.getByRole("heading", { name: "Document", exact: true })).toBeVisible();

    // Open the duplicate dialog.
    await page.locator('button[title="Duplicate Envelope"]').click();
    await expect(page.getByRole("heading", { name: "Duplicate Document" })).toBeVisible();

    // Uncheck only "Include Fields" (recipients stay included).
    await page.getByLabel("Include Fields").click();

    // Duplicate.
    await page.getByRole("dialog").getByRole("button", { name: "Duplicate", exact: true }).click();
    await expect(page).toHaveURL(
      (url) => url.pathname.endsWith("/edit") && !url.pathname.includes(document.id),
    );

    // The duplicate should keep the recipient but have no fields.
    const duplicate = assertFound(
      await db.query.envelopes.findFirst({
        where: and(
          eq(envelopes.teamId, team.id),
          eq(envelopes.type, EnvelopeType.DOCUMENT),
          ne(envelopes.id, document.id),
        ),
        orderBy: desc(envelopes.createdAt),
        with: { recipients: true, fields: true },
      }),
      "envelope",
    );

    expect(duplicate.recipients).toHaveLength(1);
    expect(duplicate.fields).toHaveLength(0);
  });

  test("download PDF dialog shows envelope items", async ({ page }) => {
    await openDocumentEnvelopeEditor(page);

    // Click the "Download PDF" sidebar action.
    await page.locator('button[title="Download PDF"]').click();

    // The download dialog should appear.
    await expect(page.getByRole("heading", { name: "Download Files" })).toBeVisible();
    await expect(page.getByText("Select the files you would like to download.")).toBeVisible();

    // At least one envelope item with an "Original" download button should be listed.
    await expect(page.getByRole("button", { name: "Original" }).first()).toBeVisible();
  });

  test("delete draft document", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);
    const documentId = surface.envelopeId;

    // Click the "Delete Document" sidebar action.
    await page.locator('button[title="Delete Envelope"]').click();

    // The delete dialog should appear.
    await expect(page.getByRole("heading", { name: "Are you sure?" })).toBeVisible();

    // For DRAFT documents no confirmation input is needed, just click "Delete".
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();

    // The page should navigate back to the documents list.
    await expect(page).toHaveURL("/esignature");

    // Verify the document was deleted from the database.
    const deletedDocument = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, documentId),
    });

    expect(deletedDocument).toBeUndefined();
  });
});
