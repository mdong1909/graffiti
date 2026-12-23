import { db } from "@db/client";
import { envelopes, recipients } from "@db/schema/index";
import { seedDocuments, seedDraftDocument, seedPendingDocument } from "@db/seed/documents";
import { seedTeam, seedTeamEmail } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import {
  checkDocumentTabCount,
  openDocument,
  selectDocumentStatusFilter,
} from "../fixtures/documents";
import { expect, test } from "../fixtures/test";

test.describe.configure({
  mode: "parallel",
});

test.describe("Find Documents UI - Personal Context", () => {
  test("a filter resets the page and stays active when paginating", async ({ page }) => {
    const { user: owner, team } = await seedUser();

    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Draft one" },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Draft two" },
    });
    await seedPendingDocument(owner, team.id, ["signer@test.graffiti.test"], {
      createDocumentOptions: { title: "Sent" },
    });

    // Start on a page that would be empty once the filter narrows the results.
    await apiSignin({
      page,
      email: owner.email,
      redirectPath: "/esignature?page=3&perPage=1",
    });

    await selectDocumentStatusFilter(page, "Draft");
    await expect(page).not.toHaveURL(/page=3/);
    await expect(page.getByRole("button", { name: "Status: Draft" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Draft two" })).toBeVisible();

    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page).toHaveURL(
      (url) => url.searchParams.get("page") === "2" && url.searchParams.get("status") === "DRAFT",
    );
    await expect(page.getByRole("link", { name: "Draft one" })).toBeVisible();
  });
});

test.describe("Find Documents UI - Sorting", () => {
  test("a heading sorts every page, flips on a second click and survives a reload", async ({
    page,
  }) => {
    const { user, team } = await seedUser();

    for (const title of ["Banana", "Apple", "Cherry", ...FILLER_TITLES]) {
      await seedDraftDocument(user, team.id, [], {
        createDocumentOptions: {
          title,
        },
      });
    }

    await apiSignin({
      page,
      email: user.email,
      redirectPath: "/esignature?page=2",
    });

    const firstRow = page.locator("tbody tr").first();
    const titleHeading = page.getByRole("columnheader", { name: "Title" });

    await titleHeading.getByRole("button").click();
    await expect(firstRow).toContainText("Apple");
    await expect(titleHeading).toHaveAttribute("aria-sort", "ascending");
    await expect(page).not.toHaveURL(/page=2/);

    await titleHeading.getByRole("button").click();
    await expect(firstRow).toContainText("Middle 9");
    await expect(titleHeading).toHaveAttribute("aria-sort", "descending");

    await page.reload();
    await expect(firstRow).toContainText("Middle 9");
    await expect(titleHeading).toHaveAttribute("aria-sort", "descending");
  });
});

test.describe("Find Documents UI - Table", () => {
  test("keeps every column's width when a title is very long", async ({ page }) => {
    const { user, team } = await seedUser();

    await seedDraftDocument(user, team.id, [], {
      createDocumentOptions: { title: "Lift contract" },
    });

    await apiSignin({
      page,
      email: user.email,
      redirectPath: "/esignature",
    });

    const headings = page.getByRole("columnheader");
    const getWidths = () =>
      headings.evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().width));

    await expect(page.getByRole("link", { name: "Lift contract" })).toBeVisible();
    const widths = await getWidths();

    await seedDraftDocument(user, team.id, [], {
      createDocumentOptions: { title: "Maintenance agreement ".repeat(20).trim() },
    });
    await page.reload();

    await expect(page.getByRole("link", { name: /^Maintenance agreement/ })).toBeVisible();
    expect(await getWidths()).toEqual(widths);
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
      redirectPath: "/esignature",
    });

    // Should show received pending and completed docs but not noise
    // Note: Received-via-email docs render as <span> not <a> since they belong to external teams
    await checkDocumentTabCount(page, "All", 2);
    await expect(
      page.getByRole("cell", { name: "Email Received Pending", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("cell", { name: "External Noise Pending" })).not.toBeVisible();

    await checkDocumentTabCount(page, "Completed", 1);
    await expect(
      page.getByRole("cell", { name: "Email Received Completed", exact: true }),
    ).toBeVisible();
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
      redirectPath: "/esignature",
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
      redirectPath: "/esignature",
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
      redirectPath: "/esignature",
    });

    // count === 0 asserts the empty-document-state is visible.
    await checkDocumentTabCount(page, "Rejected", 0);
    await checkDocumentTabCount(page, "Expired", 0);
  });

  test("expired recipients are not offered a sign action on the document", async ({ page }) => {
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
      redirectPath: "/esignature",
    });

    await openDocument(page, "Self Expired Doc");
    await expect(page.getByRole("link", { name: "Sign", exact: true })).toHaveCount(0);

    await page.goto("/esignature");
    await openDocument(page, "Self Active Doc");
    await expect(page.getByRole("link", { name: "Sign", exact: true })).toBeVisible();
  });
});

const FILLER_TITLES = Array.from({ length: 9 }, (_, index) => `Middle ${index + 1}`);
