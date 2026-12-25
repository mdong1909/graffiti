import { db } from "@db/client";
import { documentAuditLogs, envelopes } from "@db/schema/index";
import { seedDraftDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { nanoid } from "@graffiti/shared/id.ts";
import { desc, eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { findFileEditPath } from "../fixtures/file-paths";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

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
});
