import {
  DocumentStatus,
  RecipientRole,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../../db/client";
import { envelopes, folders, recipients, teamMembers } from "../../../../db/schema/index";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDraftDocument,
  seedPendingDocument,
} from "../../../../db/seed/documents";
import {
  seedTeam,
  seedTeamEmail,
  seedTeamMember,
  seedTeamMembers,
} from "../../../../db/seed/teams";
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

const callDocuments = async (
  userId: number | null,
  filters: {
    teamId?: number;
    query?: string;
    status?: string;
    senderIds?: Array<number>;
    sortBy?: string;
    sortDirection?: string;
    page?: number;
    perPage?: number;
  } = {},
) =>
  await callFateAs(userId, {
    kind: "query",
    name: "documents",
    args: {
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

const readDocuments = async (viewer: Viewer, filters?: Parameters<typeof callDocuments>[1]) => {
  const { data } = ZDocuments.parse(await callDocuments(viewer.id, filters));
  const stats: unknown = JSON.parse(data.stats);

  const shownTitles = data.rows.items.map(({ node }) => node.title);

  return {
    shownTitles,
    titles: shownTitles.toSorted(),
    stats,
  };
};

const titled = (title: string, createdAt?: Date) => ({
  createDocumentOptions: {
    title,
    createdAt,
  },
});

const seedTeamWithRoles = async () => {
  const { user: owner, team } = await seedUser();

  const [admin, agent, council] = await seedTeamMembers({
    teamId: team.id,
    members: [
      {
        role: TeamMemberRole.ADMIN,
      },
      {
        role: TeamMemberRole.AGENT,
      },
      {
        role: TeamMemberRole.COUNCIL,
      },
    ],
  });

  return { team, owner, admin, agent, council };
};

const rejectEnvelope = async (envelopeId: string) => {
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, envelopeId));
};

// The dates are set, because documents seeded in the same millisecond have no order.
const seedSortable = async () => {
  const { user: owner, team } = await seedUser({ name: "zoe" });
  const { user: signer } = await seedUser();
  const { user: otherSigner } = await seedUser();
  const agent = await seedTeamMember({
    teamId: team.id,
    name: "Adam",
    role: TeamMemberRole.AGENT,
  });

  await seedPendingDocument(
    owner,
    team.id,
    [signer, otherSigner],
    titled("banana", new Date("2026-01-01")),
  );
  await seedDraftDocument(agent, team.id, [], titled("Cherry", new Date("2026-01-02")));
  await seedCompletedDocument(owner, team.id, [signer], titled("Apple", new Date("2026-01-03")));

  return owner;
};

describe("documents", () => {
  it("lists a team's documents from every member and none from another team", async () => {
    const { team, owner, agent } = await seedTeamWithRoles();
    const { user: outsider, team: outsiderTeam } = await seedUser();

    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Owner draft" },
    });
    await seedPendingDocument(agent, team.id, [outsider], {
      createDocumentOptions: { title: "Member pending" },
    });
    await seedDraftDocument(outsider, outsiderTeam.id, [], {
      createDocumentOptions: { title: "Outsider draft" },
    });

    for (const viewer of [owner, agent]) {
      const { titles, stats } = await readDocuments(viewer);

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

    const { titles, stats } = await readDocuments(owner);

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

    const { titles, stats } = await readDocuments(recipient);

    expect(titles).toEqual(["Own draft"]);
    expect(stats).toMatchObject({ INBOX: 0, PENDING: 0, COMPLETED: 0, DRAFT: 1, ALL: 1 });
  });

  it("gives someone outside the team nothing, whatever team the request names", async () => {
    const { user: owner, team } = await seedUser();
    const { user: outsider } = await seedUser();

    await seedDraftDocument(owner, team.id, [], titled("Private"));

    expect((await readDocuments(outsider)).titles).toEqual([]);
    expect((await readDocuments(outsider, { teamId: team.id })).titles).toEqual([]);
  });

  it("gives nothing to a member whose membership ended", async () => {
    const { user: owner, team } = await seedUser();
    const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

    await seedDraftDocument(owner, team.id, [], titled("Private"));

    expect((await readDocuments(agent)).titles).toEqual(["Private"]);

    await db
      .update(teamMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(teamMembers.userId, agent.id));

    expect(refusalCodeOf(await callDocuments(agent.id))).toBe("UNAUTHORIZED");
  });

  it("refuses a signed-out caller", async () => {
    expect(refusalCodeOf(await callDocuments(null))).toBe("UNAUTHORIZED");
  });

  it("neither lists nor counts a deleted document", async () => {
    const { user: owner, team } = await seedUser();

    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Kept" },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Deleted", deletedAt: new Date() },
    });

    const { titles, stats } = await readDocuments(owner);

    expect(titles).toEqual(["Kept"]);
    expect(stats).toMatchObject({ DRAFT: 1, ALL: 1 });
  });

  it("shows every role every document, drafts included, searching or not", async () => {
    const { team, owner, admin, agent, council } = await seedTeamWithRoles();
    const { user: signer } = await seedUser({ name: "Rosalind Uncommon" });

    await seedDraftDocument(owner, team.id, [signer], titled("Visible draft"));
    await seedCompletedDocument(owner, team.id, [signer], titled("Visible completed"));

    const titles = ["Visible completed", "Visible draft"];

    for (const viewer of [admin, agent, council]) {
      const listed = await readDocuments(viewer);

      expect(listed.titles).toEqual(titles);
      expect(listed.stats).toMatchObject({ DRAFT: 1, COMPLETED: 1, ALL: 2 });

      expect((await readDocuments(viewer, { query: "Visible" })).titles).toEqual(titles);
      expect((await readDocuments(viewer, { query: "Rosalind" })).titles).toEqual(titles);
    }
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

    const { titles, stats } = await readDocuments(owner);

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
      createDocumentOptions: { title: "Sent by the agent" },
    });
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Drafted by the owner" },
    });

    const filtered = await readDocuments(members[0], { senderIds: [members[0].id] });

    expect(filtered.titles).toEqual(["Sent by the agent"]);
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
      expect((await readDocuments(owner, { status })).titles, status).toEqual(titles);
    }

    expect((await readDocuments(owner)).stats).toMatchObject({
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

    const { titles, stats } = await readDocuments(owner, { status: "EXPIRED" });

    expect(titles).toEqual(["Expired"]);
    // An expired document is still pending.
    expect(stats).toMatchObject({ EXPIRED: 1, PENDING: 3, REJECTED: 1 });
  });

  describe("sorted", () => {
    it("orders by each column in both directions, ignoring capitals", async () => {
      const owner = await seedSortable();

      const ascending = {
        title: ["Apple", "banana", "Cherry"],
        status: ["Apple", "Cherry", "banana"],
        recipients: ["Cherry", "Apple", "banana"],
        createdAt: ["banana", "Cherry", "Apple"],
      };

      for (const [sortBy, titles] of Object.entries(ascending)) {
        const up = await readDocuments(owner, { sortBy, sortDirection: "asc" });
        const down = await readDocuments(owner, { sortBy, sortDirection: "desc" });

        expect(up.shownTitles, sortBy).toEqual(titles);
        expect(down.shownTitles, sortBy).toEqual(titles.toReversed());
      }

      const bySender = await readDocuments(owner, { sortBy: "sender", sortDirection: "asc" });

      expect(bySender.shownTitles[0]).toBe("Cherry");
    });

    it("sorts the whole list before cutting it into pages", async () => {
      const owner = await seedSortable();

      const { shownTitles } = await readDocuments(owner, {
        sortBy: "title",
        sortDirection: "asc",
        page: 2,
        perPage: 2,
      });

      expect(shownTitles).toEqual(["Cherry"]);
    });

    it("shows the newest first when no order is asked for", async () => {
      const owner = await seedSortable();

      expect((await readDocuments(owner)).shownTitles).toEqual(["Apple", "Cherry", "banana"]);
    });
  });
});
