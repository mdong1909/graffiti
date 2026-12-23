import { seedCompletedDocument, seedDraftDocument, seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { checkDocumentCounts } from "../fixtures/documents";
import { clickDropdownMenuItem, openDropdownMenu } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const seedDeleteDocumentsTestRequirements = async () => {
  const [sender, recipientA, recipientB] = await Promise.all([
    seedUser({ setTeamEmailAsOwner: true }),
    seedUser({ setTeamEmailAsOwner: true }),
    seedUser({ setTeamEmailAsOwner: true }),
  ]);

  const [draftDocument, pendingDocument, completedDocument] = await Promise.all([
    seedDraftDocument(sender.user, sender.team.id, [recipientA.user, recipientB.user], {
      createDocumentOptions: { title: "Document 1 - Draft" },
    }),
    seedPendingDocument(sender.user, sender.team.id, [recipientA.user, recipientB.user], {
      createDocumentOptions: { title: "Document 1 - Pending" },
    }),
    seedCompletedDocument(sender.user, sender.team.id, [recipientA.user, recipientB.user], {
      createDocumentOptions: { title: "Document 1 - Completed" },
    }),
  ]);

  return {
    sender,
    recipients: [recipientA, recipientB],
    draftDocument,
    pendingDocument,
    completedDocument,
  };
};

test("[DOCUMENTS]: a document that has been sent cannot be deleted, only cancelled", async ({
  page,
}) => {
  const { sender } = await seedDeleteDocumentsTestRequirements();

  await apiSignin({
    page,
    email: sender.user.email,
    redirectPath: "/esignature",
  });

  for (const { title, canCancel } of [
    { title: "Document 1 - Pending", canCancel: true },
    { title: "Document 1 - Completed", canCancel: false },
  ]) {
    await openDropdownMenu(
      page,
      page.locator("tr", { hasText: title }).getByRole("button", { name: /^More for / }),
    );
    await expect(page.getByRole("menuitem", { name: "Delete" })).toHaveCount(0);
    await expect(page.getByRole("menuitem", { name: "Cancel" })).toHaveCount(canCancel ? 1 : 0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
  }
});

test("[DOCUMENTS]: deleting draft documents should permanently remove it", async ({ page }) => {
  const { sender } = await seedDeleteDocumentsTestRequirements();

  await apiSignin({
    page,
    email: sender.user.email,
    redirectPath: "/esignature",
  });

  // Open document action menu.
  const documentActionBtn = page
    .locator("tr", { hasText: "Document 1 - Draft" })
    .getByRole("button", { name: /^More for / });
  await clickDropdownMenuItem(page, documentActionBtn, "Delete");

  await page.getByRole("button", { name: "Delete" }).click();

  await expect(page.getByRole("dialog")).not.toBeVisible();

  await expect(page.getByRole("row", { name: /Document 1 - Draft/ })).not.toBeVisible();

  // Check document counts.
  await checkDocumentCounts(page, { inbox: 0, pending: 1, completed: 1, draft: 0, all: 2 });
});

test("[DOCUMENTS]: deleting documents as a recipient should only hide it for them", async ({
  page,
}) => {
  const { sender, recipients } = await seedDeleteDocumentsTestRequirements();
  const recipientA = recipients[0];
  const recipientB = recipients[1];

  await apiSignin({
    page,
    email: recipientA.user.email,
    redirectPath: "/esignature",
  });

  // Open document action menu.
  const completedDocActionBtn = page
    .locator("tr", { hasText: "Document 1 - Completed" })
    .getByRole("button", { name: /^More for / });
  // Delete document.
  await clickDropdownMenuItem(page, completedDocActionBtn, "Hide");
  await page.getByRole("button", { name: "Hide" }).click({ force: true });
  // The dialog closes once the server has answered and the list has refetched.
  await expect(page.getByRole("dialog")).not.toBeVisible();

  const pendingDocActionBtn = page
    .locator("tr", { hasText: "Document 1 - Pending" })
    .getByRole("button", { name: /^More for / });
  // Delete document.
  await clickDropdownMenuItem(page, pendingDocActionBtn, "Hide");
  await page.getByRole("button", { name: "Hide" }).click({ force: true });

  // The dialog closes once the server has answered and the list has refetched.
  await expect(page.getByRole("dialog")).not.toBeVisible();

  // Check document counts.
  await expect(page.getByRole("row", { name: /Document 1 - Completed/ })).not.toBeVisible();
  await expect(page.getByRole("row", { name: /Document 1 - Pending/ })).not.toBeVisible();
  await checkDocumentCounts(page, { inbox: 0, pending: 0, completed: 0, draft: 0, all: 0 });

  // Sign into the sender account.
  await apiSignout({ page });
  await apiSignin({
    page,
    email: sender.user.email,
    redirectPath: "/esignature",
  });

  // Check document counts for sender.
  await checkDocumentCounts(page, { inbox: 0, pending: 1, completed: 1, draft: 1, all: 3 });

  // Sign into the other recipient account.
  await apiSignout({ page });
  await apiSignin({
    page,
    email: recipientB.user.email,
    redirectPath: "/esignature",
  });

  // Check document counts for other recipient.
  await checkDocumentCounts(page, { inbox: 1, pending: 0, completed: 1, draft: 0, all: 2 });
});
