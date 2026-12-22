import { DocumentStatus, SigningStatus } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes, folders, recipients } from "@graffiti/db/schema";
import { seedDocuments, seedDraftDocument, seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedTeam, seedTeamEmail } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { checkDocumentTabCount, toggleDocumentSenderFilter } from "../fixtures/documents";
import { expect, test } from "../fixtures/test";

test.describe.configure({
  mode: "parallel",
});

test.describe("Find Documents UI - Personal Context", () => {
  test("search resets the page and stays active when paginating", async ({ page }) => {
    const { user: owner, team } = await seedUser();

    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Quarterly Report 2023" },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Quarterly Report 2024" },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Annual Budget Plan" },
    });

    // Start on a page that would be empty once the search narrows the results.
    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents?page=3&perPage=1`,
    });

    await page.getByPlaceholder("Search documents...").fill("Quarterly");
    await page.waitForURL(
      (url) => url.searchParams.get("query") === "Quarterly" && !url.searchParams.has("page"),
    );

    await expect(page.getByRole("link", { name: "Quarterly Report 2024" })).toBeVisible();

    await page.getByRole("button", { name: "Go to next page" }).click();
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get("page") === "2" && url.searchParams.get("query") === "Quarterly",
    );
    await expect(page.getByRole("link", { name: "Quarterly Report 2023" })).toBeVisible();
  });

  test("should show documents from the root and from folders", async ({ page }) => {
    const { user: owner, team } = await seedUser();

    const [createdFolder] = await db
      .insert(folders)
      .values({
        name: "My Folder",
        teamId: team.id,
        userId: owner.id,
        type: "DOCUMENT",
      })
      .returning();

    const folder = assertFound(createdFolder, "folder");

    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Root Level Doc", folderId: null },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Folder Level Doc", folderId: folder.id },
    });

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    await checkDocumentTabCount(page, "All", 2);
    await expect(page.getByRole("link", { name: "Root Level Doc" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Folder Level Doc", exact: true })).toBeVisible();
  });
});

test.describe("Find Documents UI - Team with Team Email", () => {
  test("should show documents sent TO team email", async ({ page }) => {
    const { team, owner } = await seedTeam();

    const teamEmail = `team-ui-email-${team.id}@test.graffiti.test`;
    await seedTeamEmail({ email: teamEmail, teamId: team.id });

    const { user: externalUser, team: externalTeam } = await seedUser();
    const { user: externalUser2 } = await seedUser();

    await seedDocuments([
      {
        sender: externalUser,
        teamId: externalTeam.id,
        recipients: [teamEmail],
        type: DocumentStatus.PENDING,
        documentOptions: { title: "Email Received Pending" },
      },
      {
        sender: externalUser,
        teamId: externalTeam.id,
        recipients: [teamEmail],
        type: DocumentStatus.COMPLETED,
        documentOptions: { title: "Email Received Completed" },
      },
    ]);

    // Noise: docs between external users (should NOT appear in team context)
    await seedPendingDocument(externalUser, externalTeam.id, [externalUser2], {
      createDocumentOptions: { title: "External Noise Pending" },
    });

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // Should show received pending and completed docs but not noise
    // Note: Received-via-email docs render as <span> not <a> since they belong to external teams
    await checkDocumentTabCount(page, "All", 2);
    await expect(page.getByRole("cell", { name: "Email Received Pending" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "External Noise Pending" })).not.toBeVisible();

    await checkDocumentTabCount(page, "Completed", 1);
    await expect(page.getByRole("cell", { name: "Email Received Completed" })).toBeVisible();
  });
});

test.describe("Find Documents UI - Sender Filter", () => {
  test("sender filter should narrow results correctly", async ({ page }) => {
    const {
      team,
      owner,
      members: [member1, member2],
    } = await seedTeam({ createTeamMembers: 2 });

    const { user: outsideUser } = await seedUser();

    await seedDocuments([
      {
        sender: owner,
        teamId: team.id,
        recipients: [outsideUser],
        type: DocumentStatus.PENDING,
        documentOptions: { title: "Owner Sent Doc" },
      },
      {
        sender: member1,
        teamId: team.id,
        recipients: [outsideUser],
        type: DocumentStatus.PENDING,
        documentOptions: { title: "Member1 Sent Doc" },
      },
      {
        sender: member2,
        teamId: team.id,
        recipients: [],
        type: DocumentStatus.DRAFT,
        documentOptions: { title: "Member2 Draft Doc" },
      },
    ]);

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // Unfiltered: 3 docs total
    await checkDocumentTabCount(page, "All", 3);

    // Filter by member1
    await toggleDocumentSenderFilter(page, member1.name ?? "");

    // Should only show member1's doc
    await checkDocumentTabCount(page, "All", 1);
    await expect(page.getByRole("link", { name: "Member1 Sent Doc" })).toBeVisible();
  });
});

test.describe("Find Documents UI - Rejected and Expired Tabs", () => {
  const PAST = new Date(Date.now() - 24 * 60 * 60 * 1000);

  test("rejected tab lists rejected documents and counts them independently", async ({ page }) => {
    const { user: owner, team } = await seedUser();
    const { user: recipient } = await seedUser();

    // A rejected document: envelope status REJECTED + a recipient who rejected.
    const rejectedDoc = await seedPendingDocument(owner, team.id, [recipient], {
      createDocumentOptions: { title: "Rejected Doc" },
    });
    await db
      .update(envelopes)
      .set({ status: DocumentStatus.REJECTED })
      .where(eq(envelopes.id, rejectedDoc.id));
    await db
      .update(recipients)
      .set({ signingStatus: SigningStatus.REJECTED })
      .where(eq(recipients.envelopeId, rejectedDoc.id));

    // A plain pending document (noise — must not appear under Rejected).
    await seedPendingDocument(owner, team.id, [recipient], {
      createDocumentOptions: { title: "Plain Pending Doc" },
    });

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    await checkDocumentTabCount(page, "Rejected", 1);
    await expect(page.getByRole("link", { name: "Rejected Doc" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Plain Pending Doc" })).not.toBeVisible();
  });

  test("expired tab lists documents with an expired recipient and shows empty state otherwise", async ({
    page,
  }) => {
    const { user: owner, team } = await seedUser();
    const { user: recipient } = await seedUser();

    const expiredDoc = await seedPendingDocument(owner, team.id, [recipient], {
      createDocumentOptions: { title: "Expired Doc" },
    });
    await db
      .update(recipients)
      .set({ expiresAt: PAST })
      .where(eq(recipients.envelopeId, expiredDoc.id));

    // Active pending doc — recipient link not expired.
    await seedPendingDocument(owner, team.id, [recipient], {
      createDocumentOptions: { title: "Active Doc" },
    });

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // Expired doc is still PENDING, so it appears under both Pending and Expired.
    await checkDocumentTabCount(page, "Pending", 2);
    await checkDocumentTabCount(page, "Expired", 1);
    await expect(page.getByRole("link", { name: "Expired Doc" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Active Doc" })).not.toBeVisible();
  });

  test("rejected and expired tabs show tailored empty states when nothing matches", async ({
    page,
  }) => {
    const { user: owner, team } = await seedUser();
    const { user: recipient } = await seedUser();

    await seedPendingDocument(owner, team.id, [recipient], {
      createDocumentOptions: { title: "Just Pending" },
    });

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // count === 0 asserts the empty-document-state is visible.
    await checkDocumentTabCount(page, "Rejected", 0);
    await checkDocumentTabCount(page, "Expired", 0);
  });

  test("expired recipients are not offered a sign action in the documents table", async ({
    page,
  }) => {
    const { user: owner, team } = await seedUser();

    const expiredDoc = await seedPendingDocument(owner, team.id, [owner], {
      createDocumentOptions: { title: "Self Expired Doc" },
    });
    await db
      .update(recipients)
      .set({ expiresAt: PAST })
      .where(eq(recipients.envelopeId, expiredDoc.id));

    await seedPendingDocument(owner, team.id, [owner], {
      createDocumentOptions: { title: "Self Active Doc" },
    });

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    const expiredRow = page.getByRole("row").filter({ hasText: "Self Expired Doc" });
    const activeRow = page.getByRole("row").filter({ hasText: "Self Active Doc" });

    await expect(expiredRow.getByRole("button", { name: "Expired" })).toBeDisabled();
    await expect(expiredRow.getByRole("link", { name: "Sign", exact: true })).toHaveCount(0);
    await expect(activeRow.getByRole("link", { name: "Sign", exact: true })).toBeVisible();
  });
});
