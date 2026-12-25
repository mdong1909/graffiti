import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedTeam, seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { DocumentStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { openDocument } from "../fixtures/documents";
import { clickDropdownMenuItem } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const seedCancelDocumentsTestRequirements = async () => {
  const [sender, recipientA, recipientB] = await Promise.all([
    seedUser({ setTeamEmailAsOwner: true }),
    seedUser({ setTeamEmailAsOwner: true }),
    seedUser({ setTeamEmailAsOwner: true }),
  ]);

  const pendingDocument = await seedPendingDocument(
    sender.user,
    sender.team.id,
    [recipientA.user, recipientB.user],
    {
      createDocumentOptions: { title: "Document 1 - Pending" },
    },
  );

  return {
    sender,
    pendingDocument,
  };
};

const cancelDocumentViaUi = async (page: Page, documentTitle: string, reason?: string) => {
  await clickDropdownMenuItem(page, await openDocument(page, documentTitle), "Cancel");

  await expect(page.getByRole("heading", { name: "Are you sure?" })).toBeVisible();

  if (reason) {
    await page.getByPlaceholder("Add an optional reason for cancelling this document").fill(reason);
  }

  await page.getByRole("button", { name: "Cancel document" }).click();
  await expect(page.getByRole("heading", { name: "Are you sure?" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Request signatures" })).toBeVisible();
};

test("[DOCUMENTS]: cancelling a pending document keeps its file as cancelled", async ({ page }) => {
  const { sender, pendingDocument } = await seedCancelDocumentsTestRequirements();

  await apiSignin({
    page,
    email: sender.user.email,
    redirectPath: "/files",
  });

  await cancelDocumentViaUi(page, "Document 1 - Pending", "No longer required");

  await page.goto("/files");

  // Its file stays, unlike a deleted one.
  await expect(page.getByRole("article", { name: "Document 1 - Pending" })).toContainText(
    "Cancelled",
  );

  // The envelope status is persisted as CANCELLED.
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, pendingDocument.id),
      columns: {
        status: true,
        completedAt: true,
        deletedAt: true,
      },
    }),
    "envelope",
  );

  expect(envelope.status).toBe(DocumentStatus.CANCELLED);
  expect(envelope.completedAt).not.toBeNull();
  expect(envelope.deletedAt).toBeNull();
});

test("[DOCUMENTS]: a cancelled document stays on record and cannot be deleted", async ({
  page,
}) => {
  const { sender } = await seedCancelDocumentsTestRequirements();

  await apiSignin({
    page,
    email: sender.user.email,
    redirectPath: "/files",
  });

  await cancelDocumentViaUi(page, "Document 1 - Pending");
  await page.getByTestId("document-page-view-action-btn").click();
  await expect(page.getByRole("menuitem")).toHaveText(["Audit Logs", "Duplicate"]);
});

test("[DOCUMENTS]: an admin sees and can use the Cancel action on a document they do not own", async ({
  page,
}) => {
  const { team, owner } = await seedTeam();

  const adminUser = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });

  const { user: recipient } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, [recipient], {
    createDocumentOptions: { title: "Admin Cancellable Document" },
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/files",
  });

  await cancelDocumentViaUi(page, "Admin Cancellable Document");

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      columns: {
        status: true,
      },
    }),
    "envelope",
  );

  expect(envelope.status).toBe(DocumentStatus.CANCELLED);
});
