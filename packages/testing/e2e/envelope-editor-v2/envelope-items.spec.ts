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

const openDraftDocumentEditor = async (page: Page) => {
  const recipientEmail = `recipient-${nanoid()}@test.graffiti.test`;
  const { user, team } = await seedUser();
  const document = await seedDraftDocument(user, team.id, [recipientEmail]);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: await findFileEditPath(document.id),
  });

  await expect(page.getByRole("button", { name: "Rename" })).toBeVisible();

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
  test("saves the new name for both", async ({ page }) => {
    const document = await openDraftDocumentEditor(page);

    await page.getByRole("button", { name: "Rename" }).click();
    await page.getByRole("textbox", { name: "Document title" }).fill("Updated Title");
    await page.keyboard.press("Enter");
    await expectSavedTitles(document.id, "Updated Title", "Updated Title");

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
