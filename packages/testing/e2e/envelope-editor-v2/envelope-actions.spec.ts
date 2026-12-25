import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { seedDraftDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { DocumentDistributionMethod } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, ne } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import {
  addMyselfAsSigner,
  openDocumentEnvelopeEditor,
  placeFieldOnCanvas,
} from "../fixtures/envelope-editor";
import { findFileEditPath, findFilePath } from "../fixtures/file-paths";
import { clickDropdownMenuItem } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

/** What can be done with a contract besides setting it up is in the menu on its file. */
const chooseFileAction = async (page: Page, envelopeId: string, action: string) => {
  await page.goto(await findFilePath(envelopeId));
  await clickDropdownMenuItem(page, page.getByTestId("document-page-view-action-btn"), action);
};

test.describe("document editor", () => {
  test("send document as links to share, without an email", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);

    await addMyselfAsSigner(page);
    await placeFieldOnCanvas(page, "Signature", { x: 120, y: 140 });
    await page.getByRole("button", { name: "Request signatures" }).click();

    const dialog = page.getByRole("dialog", { name: "Request signatures" });

    await dialog.getByText("I’ll share the links").click();
    await expect(dialog.getByLabel("Message (optional)")).toBeHidden();
    await dialog.getByRole("button", { name: "Create links" }).click();

    // The file opens pointing at where the links are copied.
    await expect(page.getByRole("tooltip", { name: "Copy Signing Links" })).toBeVisible();

    const sent = assertFound(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, surface.envelopeId),
        with: { documentMeta: true },
      }),
      "envelope",
    );

    expect(sent.documentMeta.distributionMethod).toBe(DocumentDistributionMethod.NONE);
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
      redirectPath: null,
    });

    await chooseFileAction(page, document.id, "Duplicate");
    await expect(page.getByRole("heading", { name: "Duplicate Document" })).toBeVisible();

    // Uncheck "Include Recipients" — this also disables and unchecks "Include Fields".
    await page.getByLabel("Include Recipients").click();
    await expect(page.getByLabel("Include Fields")).toBeDisabled();

    // Duplicate.
    const editPath = await findFileEditPath(document.id);

    await page
      .getByRole("dialog", { name: "Duplicate Document" })
      .getByRole("button", { name: "Duplicate", exact: true })
      .click();
    await expect(page).toHaveURL(
      ({ pathname }) => pathname.endsWith("/edit") && pathname !== editPath,
    );

    // The duplicate should have neither recipients nor fields.
    const duplicate = assertFound(
      await db.query.envelopes.findFirst({
        where: and(eq(envelopes.teamId, team.id), ne(envelopes.id, document.id)),
        orderBy: desc(envelopes.createdAt),
        with: { recipients: true, fields: true },
      }),
      "envelope",
    );

    expect(duplicate.recipients).toHaveLength(0);
    expect(duplicate.fields).toHaveLength(0);
  });

  test("download PDF dialog shows envelope items", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);

    await chooseFileAction(page, surface.envelopeId, "Download");

    // The download dialog should appear.
    await expect(page.getByRole("heading", { name: "Download Files" })).toBeVisible();
    await expect(page.getByText("Select the files you would like to download.")).toBeVisible();

    // At least one envelope item with an "Original" download button should be listed.
    await expect(page.getByRole("button", { name: "Original" }).first()).toBeVisible();
  });
});
