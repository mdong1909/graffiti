import {
  DocumentStatus,
  DocumentVisibility,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import {
  seedBlankDocument,
  seedDocuments,
  seedPendingDocument,
} from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { searchDocumentsWithKeyword } from "./search-documents-with-keyword.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const searchTitles = async (userId: number, query: string) =>
  (await searchDocumentsWithKeyword({ userId, query })).map(({ title }) => title).sort();

describe("searchDocumentsWithKeyword", () => {
  it("finds a team's documents each role may see, by title or recipient email", async () => {
    const { user: owner, team } = await seedUser();
    const { user: recipient } = await seedUser();

    await seedDocuments(
      [
        DocumentVisibility.EVERYONE,
        DocumentVisibility.MANAGER_AND_ABOVE,
        DocumentVisibility.ADMIN,
      ].map((visibility) => ({
        sender: owner,
        teamId: team.id,
        recipients: [recipient],
        type: DocumentStatus.COMPLETED,
        documentOptions: {
          visibility,
          title: `Lease ${visibility}`,
        },
      })),
    );

    const visibleTitles = [
      { role: TeamMemberRole.MEMBER, titles: ["Lease EVERYONE"] },
      { role: TeamMemberRole.MANAGER, titles: ["Lease EVERYONE", "Lease MANAGER_AND_ABOVE"] },
      {
        role: TeamMemberRole.ADMIN,
        titles: ["Lease ADMIN", "Lease EVERYONE", "Lease MANAGER_AND_ABOVE"],
      },
    ];

    for (const { role, titles } of visibleTitles) {
      const { id } = await seedTeamMember({ teamId: team.id, role });

      expect(await searchTitles(id, "lease")).toEqual(titles);
      expect(await searchTitles(id, recipient.email)).toEqual(titles);
    }
  });

  it("finds nothing of another team, and takes LIKE wildcards literally", async () => {
    const { user, team } = await seedUser();
    const { user: otherUser, team: otherTeam } = await seedUser();

    await seedBlankDocument(user, team.id, { createDocumentOptions: { title: "Bonus 50%" } });
    await seedBlankDocument(user, team.id, { createDocumentOptions: { title: "Bonus plan" } });
    await seedBlankDocument(otherUser, otherTeam.id, {
      createDocumentOptions: { title: "Bonus 50% elsewhere" },
    });

    expect(await searchTitles(user.id, "bonus")).toEqual(["Bonus 50%", "Bonus plan"]);
    expect(await searchTitles(user.id, "%")).toEqual(["Bonus 50%"]);
    expect(await searchTitles(user.id, "_")).toEqual([]);
  });

  it("gives a recipient their own signing link, and shows no signing token otherwise", async () => {
    const { user: owner, team } = await seedUser();
    const { user: recipient } = await seedUser();
    const { user: otherRecipient } = await seedUser();
    const document = await seedPendingDocument(owner, team.id, [recipient, otherRecipient], {
      createDocumentOptions: { title: "Supplier contract" },
    });
    const tokenOf = (email: string) =>
      document.recipients.find((stored) => stored.email === email)?.token;

    const value = expect.stringContaining(document.id);
    const ownResult = await searchDocumentsWithKeyword({ userId: owner.id, query: "supplier" });
    const recipientResult = await searchDocumentsWithKeyword({
      userId: recipient.id,
      query: "supplier",
    });

    expect(ownResult).toEqual([
      { title: "Supplier contract", path: `/t/${team.url}/documents/${document.id}`, value },
    ]);
    expect(recipientResult).toEqual([
      { title: "Supplier contract", path: `/sign/${tokenOf(recipient.email)}`, value },
    ]);

    for (const { token } of document.recipients) {
      expect(ownResult[0].value).not.toContain(token);
      expect(recipientResult[0].value).not.toContain(token);
    }
  });

  it("leaves out deleted documents", async () => {
    const { user, team } = await seedUser();
    const deleted = await seedBlankDocument(user, team.id, {
      createDocumentOptions: { title: "Archive deleted" },
    });

    await seedBlankDocument(user, team.id, { createDocumentOptions: { title: "Archive kept" } });
    await db
      .update(envelopes)
      .set({
        deletedAt: new Date(),
      })
      .where(eq(envelopes.id, deleted.id));

    expect(await searchTitles(user.id, "archive")).toEqual(["Archive kept"]);
  });

  it("finds a document by its external id", async () => {
    const { user, team } = await seedUser();

    await seedBlankDocument(user, team.id, {
      createDocumentOptions: { title: "First order", externalId: "crm-1042" },
    });
    await seedBlankDocument(user, team.id, {
      createDocumentOptions: { title: "Second order", externalId: "crm-2001" },
    });

    expect(await searchTitles(user.id, "CRM-104")).toEqual(["First order"]);
  });
});
