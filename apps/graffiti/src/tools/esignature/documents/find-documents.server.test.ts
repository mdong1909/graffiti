import {
  DocumentStatus,
  DocumentVisibility,
  RecipientRole,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../../db/client";
import { envelopes, folders, recipients } from "../../../../db/schema/index";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDocuments,
  seedDraftDocument,
  seedPendingDocument,
} from "../../../../db/seed/documents";
import { seedTeam, seedTeamEmail, seedTeamMembers } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const YESTERDAY = new Date(Date.now() - 24 * 60 * 60 * 1000);

type Viewer = { id: number };
type Team = { url: string };

const callDocuments = async (
  userId: number | null,
  team: Team,
  filters: { query?: string; status?: string; senderIds?: Array<number> } = {},
) =>
  await callFateAs(userId, {
    kind: "query",
    name: "documents",
    args: {
      teamUrl: team.url,
      ...filters,
    },
    select: ["count", "stats", "rows.envelopeId", "rows.title"],
  });

const ZDocuments = z.object({
  ok: z.literal(true),
  data: z.object({
    stats: z.string(),
    rows: z.object({
      items: z.array(
        z.object({
          node: z.object({
            title: z.string(),
          }),
        }),
      ),
    }),
  }),
});

const readDocuments = async (
  viewer: Viewer,
  team: Team,
  filters?: Parameters<typeof callDocuments>[2],
) => {
  const { data } = ZDocuments.parse(await callDocuments(viewer.id, team, filters));
  const stats: unknown = JSON.parse(data.stats);

  return {
    titles: data.rows.items.map(({ node }) => node.title).sort(),
    stats,
  };
};

const titled = (title: string) => ({
  createDocumentOptions: {
    title,
  },
});

const adminOnly = (title: string) => ({
  createDocumentOptions: {
    title,
    visibility: DocumentVisibility.ADMIN,
  },
});

const seedTeamWithRoles = async () => {
  const { user: owner, team } = await seedUser();

  const [admin, manager, member] = await seedTeamMembers({
    teamId: team.id,
    members: [
      {
        role: TeamMemberRole.ADMIN,
      },
      {
        role: TeamMemberRole.MANAGER,
      },
      {
        role: TeamMemberRole.MEMBER,
      },
    ],
  });

  return { team, owner, admin, manager, member };
};

const rejectEnvelope = async (envelopeId: string) => {
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, envelopeId));
};

describe("documents", () => {
  it("lists a team's documents from every member and none from another team", async () => {
    const { team, owner, member } = await seedTeamWithRoles();
    const { user: outsider, team: outsiderTeam } = await seedUser();

    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Owner draft" },
    });
    await seedPendingDocument(member, team.id, [outsider], {
      createDocumentOptions: { title: "Member pending" },
    });
    await seedDraftDocument(outsider, outsiderTeam.id, [], {
      createDocumentOptions: { title: "Outsider draft" },
    });

    for (const viewer of [owner, member]) {
      const { titles, stats } = await readDocuments(viewer, team);

      expect(titles).toEqual(["Member pending", "Owner draft"]);
      expect(stats).toMatchObject({ DRAFT: 1, PENDING: 1, ALL: 2 });
    }
  });

  // The app has no folder navigation, so a document in a folder would otherwise be out of reach.
  it("lists documents in folders along with the rest", async () => {
    const { user: owner, team } = await seedUser();
    const [folder] = await db
      .insert(folders)
      .values({
        name: "Contracts",
        teamId: team.id,
        userId: owner.id,
        type: "DOCUMENT",
      })
      .returning();

    await seedDraftDocument(owner, team.id, [], titled("At the root"));
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "In a folder", folderId: folder.id },
    });

    const { titles, stats } = await readDocuments(owner, team);

    expect(titles).toEqual(["At the root", "In a folder"]);
    expect(stats).toMatchObject({ DRAFT: 2, ALL: 2 });
  });

  it("leaves a received document out of the recipient's own team list and inbox count", async () => {
    const { user: sender, team: senderTeam } = await seedUser();
    const { user: recipient, team: recipientTeam } = await seedUser();

    await seedPendingDocument(sender, senderTeam.id, [recipient], {
      createDocumentOptions: { title: "Received pending" },
    });
    await seedCompletedDocument(sender, senderTeam.id, [recipient], {
      createDocumentOptions: { title: "Received completed" },
    });
    await seedDraftDocument(recipient, recipientTeam.id, [], {
      createDocumentOptions: { title: "Own draft" },
    });

    const { titles, stats } = await readDocuments(recipient, recipientTeam);

    expect(titles).toEqual(["Own draft"]);
    expect(stats).toMatchObject({ INBOX: 0, PENDING: 0, COMPLETED: 0, DRAFT: 1, ALL: 1 });
  });

  it("gives someone outside the team nothing", async () => {
    const { user: owner, team } = await seedUser();
    const { user: outsider } = await seedUser();

    await seedDraftDocument(owner, team.id, []);

    expect(await callDocuments(outsider.id, team)).toEqual({ ok: true, data: null });
  });

  it("refuses a signed-out caller", async () => {
    const { team } = await seedUser();

    expect(refusalCodeOf(await callDocuments(null, team))).toBe("UNAUTHORIZED");
  });

  it("neither lists nor counts a deleted document", async () => {
    const { user: owner, team } = await seedUser();

    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Kept" },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Deleted", deletedAt: new Date() },
    });

    const { titles, stats } = await readDocuments(owner, team);

    expect(titles).toEqual(["Kept"]);
    expect(stats).toMatchObject({ DRAFT: 1, ALL: 1 });
  });

  it("shows each role the documents its visibility allows, searching or not", async () => {
    const { team, owner, admin, manager, member } = await seedTeamWithRoles();
    const { user: signer } = await seedUser({ name: "Rosalind Uncommon" });

    await seedDocuments(
      [
        DocumentVisibility.ADMIN,
        DocumentVisibility.EVERYONE,
        DocumentVisibility.MANAGER_AND_ABOVE,
      ].map((visibility) => ({
        sender: owner,
        teamId: team.id,
        recipients: [signer],
        type: DocumentStatus.COMPLETED,
        documentOptions: {
          title: `Visible to ${visibility}`,
          visibility,
        },
      })),
    );

    const expectedTitles = [
      {
        viewer: admin,
        titles: ["Visible to ADMIN", "Visible to EVERYONE", "Visible to MANAGER_AND_ABOVE"],
      },
      {
        viewer: manager,
        titles: ["Visible to EVERYONE", "Visible to MANAGER_AND_ABOVE"],
      },
      {
        viewer: member,
        titles: ["Visible to EVERYONE"],
      },
    ];

    for (const { viewer, titles } of expectedTitles) {
      const listed = await readDocuments(viewer, team);

      expect(listed.titles).toEqual(titles);
      expect(listed.stats).toMatchObject({ COMPLETED: titles.length, ALL: titles.length });

      expect((await readDocuments(viewer, team, { query: "Visible to" })).titles).toEqual(titles);
      expect((await readDocuments(viewer, team, { query: "Rosalind" })).titles).toEqual(titles);
    }
  });

  it("shows a member an admin-only document they own or receive", async () => {
    const { team, owner, member } = await seedTeamWithRoles();

    await seedPendingDocument(member, team.id, [owner], adminOnly("Owned"));
    await seedPendingDocument(owner, team.id, [member], adminOnly("Received"));
    await seedPendingDocument(owner, team.id, [owner], adminOnly("Hidden"));

    expect((await readDocuments(member, team)).titles).toEqual(["Owned", "Received"]);
  });

  it("lists documents sent to the team email, but not someone else's drafts to it", async () => {
    const { team, owner } = await seedTeam();
    const { user: sender, team: senderTeam } = await seedUser();
    const teamEmail = `team-email-${team.id}@test.graffiti.test`;

    await seedTeamEmail({ email: teamEmail, teamId: team.id });

    await seedPendingDocument(sender, senderTeam.id, [teamEmail], {
      createDocumentOptions: { title: "Received pending" },
    });
    await seedCompletedDocument(sender, senderTeam.id, [teamEmail], {
      createDocumentOptions: { title: "Received completed" },
    });
    await seedDraftDocument(sender, senderTeam.id, [teamEmail], {
      createDocumentOptions: { title: "Unsent draft" },
    });
    await seedPendingDocument(sender, senderTeam.id, [owner], {
      createDocumentOptions: { title: "Sent to the owner alone" },
    });
    await seedPendingDocument(owner, team.id, [sender], {
      createDocumentOptions: { title: "Own pending" },
    });

    const { titles, stats } = await readDocuments(owner, team);

    expect(titles).toEqual(["Own pending", "Received completed", "Received pending"]);
    expect(stats).toMatchObject({ INBOX: 1, PENDING: 1, COMPLETED: 1, DRAFT: 0, ALL: 3 });
  });

  it("leaves out what the team email received when filtering by sender", async () => {
    const { team, owner, members } = await seedTeam({ createTeamMembers: 1 });
    const { user: sender, team: senderTeam } = await seedUser();

    await seedTeamEmail({ email: owner.email, teamId: team.id });

    await seedPendingDocument(sender, senderTeam.id, [owner], {
      createDocumentOptions: { title: "Received" },
    });
    await seedPendingDocument(members[0], team.id, [sender], {
      createDocumentOptions: { title: "Sent by the member" },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Drafted by the owner" },
    });

    const filtered = await readDocuments(members[0], team, { senderIds: [members[0].id] });

    expect(filtered.titles).toEqual(["Sent by the member"]);
    expect(filtered.stats).toMatchObject({ INBOX: 0, PENDING: 1, DRAFT: 0, ALL: 1 });
  });

  it("lists only a status's own documents", async () => {
    const { user: owner, team } = await seedUser();
    const { user: signer } = await seedUser();

    await seedDraftDocument(owner, team.id, [], titled("Draft"));
    await seedPendingDocument(owner, team.id, [signer], titled("Pending"));
    await seedCompletedDocument(owner, team.id, [signer], titled("Completed"));
    await seedCancelledDocument(owner, team.id, [signer], titled("Cancelled"));

    const rejected = await seedPendingDocument(owner, team.id, [signer], titled("Rejected"));

    await rejectEnvelope(rejected.id);

    const expectedTitles = {
      DRAFT: ["Draft"],
      PENDING: ["Pending"],
      COMPLETED: ["Completed"],
      CANCELLED: ["Cancelled"],
      REJECTED: ["Rejected"],
    };

    for (const [status, titles] of Object.entries(expectedTitles)) {
      expect((await readDocuments(owner, team, { status })).titles, status).toEqual(titles);
    }

    expect((await readDocuments(owner, team)).stats).toMatchObject({
      DRAFT: 1,
      PENDING: 1,
      COMPLETED: 1,
      CANCELLED: 1,
      REJECTED: 1,
      ALL: 5,
    });
  });

  it("leaves recipients who signed, only get a copy, or belong to a rejected document out of expired", async () => {
    const { user: owner, team } = await seedUser();
    const { user: signer } = await seedUser();

    const seedExpired = async (
      title: string,
      values: Partial<typeof recipients.$inferInsert> = {},
    ) => {
      const document = await seedPendingDocument(owner, team.id, [signer], {
        createDocumentOptions: {
          title,
        },
      });

      await db
        .update(recipients)
        .set({
          expiresAt: YESTERDAY,
          ...values,
        })
        .where(eq(recipients.envelopeId, document.id));

      return document;
    };

    await seedExpired("Expired");
    await seedExpired("Signed in time", { signingStatus: SigningStatus.SIGNED });
    await seedExpired("Copy only", { role: RecipientRole.CC });

    const rejected = await seedExpired("Rejected");

    await rejectEnvelope(rejected.id);

    const { titles, stats } = await readDocuments(owner, team, { status: "EXPIRED" });

    expect(titles).toEqual(["Expired"]);
    // An expired document is still pending.
    expect(stats).toMatchObject({ EXPIRED: 1, PENDING: 3, REJECTED: 1 });
  });
});
