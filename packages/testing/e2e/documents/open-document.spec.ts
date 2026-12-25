import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDraftDocument,
  seedPendingDocument,
} from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { openDocument } from "../fixtures/documents";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const titled = (title: string) => ({
  createDocumentOptions: {
    title,
  },
});

const openDocuments = async (page: Page) => {
  const { user, team } = await seedUser();

  await seedDraftDocument(user, team.id, [], titled("Draft contract"));
  await seedCompletedDocument(user, team.id, [user], titled("Completed contract"));
  await seedPendingDocument(user, team.id, [user], titled("Contract to sign"));
  await seedCancelledDocument(user, team.id, [user], titled("Cancelled contract"));

  const rejected = await seedPendingDocument(user, team.id, [user], titled("Rejected contract"));

  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, rejected.id));

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/files",
  });
};

test("[OPEN_DOCUMENT]: its file opens the contract with what its status allows", async ({
  page,
}) => {
  await openDocuments(page);

  for (const { title, actions } of [
    { title: "Draft contract", actions: ["Download", "Audit Logs", "Duplicate"] },
    {
      title: "Contract to sign",
      actions: [
        "Resend",
        "Signing Links",
        "View setup",
        "Download",
        "Audit Logs",
        "Duplicate",
        "Cancel",
      ],
    },
    { title: "Completed contract", actions: ["Download", "Audit Logs", "Duplicate"] },
    { title: "Rejected contract", actions: ["Audit Logs", "Duplicate"] },
    { title: "Cancelled contract", actions: ["Audit Logs", "Duplicate"] },
  ]) {
    const menu = await openDocument(page, title);

    await expect(page.getByRole("dialog", { name: title })).toBeVisible();
    await menu.click();
    await expect(page.getByRole("menuitem")).toHaveText(actions);
    await page.goto("/files");
  }
});
