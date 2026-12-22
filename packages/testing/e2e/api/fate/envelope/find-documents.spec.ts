import {
  DocumentStatus,
  DocumentVisibility,
  RecipientRole,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes, recipients } from "@graffiti/db/schema";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDocuments,
  seedDraftDocument,
  seedPendingDocument,
} from "@graffiti/db/seed/documents";
import { seedTeam, seedTeamEmail, seedTeamMembers } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { eq } from "drizzle-orm";

import { newAnonymousApi } from "../../../fixtures/api-contexts";
import { apiSignInAs } from "../../../fixtures/api-seeds";
import { fateDocuments, fateErrorCode } from "../../../fixtures/fate-envelope";
import { expect, test } from "../../../fixtures/test";

/**
 * Which documents the `documents` root lists for whom, and what it counts per status. The page that shows them is
 * covered by `documents/find-documents.spec.ts`.
 */

test.describe.configure({ mode: "parallel" });

const YESTERDAY = new Date(Date.now() - 24 * 60 * 60 * 1000);

type Viewer = Parameters<typeof apiSignInAs>[0];
type Team = { id: number; url: string };

const readDocuments = async (viewer: Viewer, team: Team, filters: Record<string, unknown> = {}) => {
  const api = await apiSignInAs(viewer, team);

  const { result, data } = await fateDocuments(api, {
    teamUrl: team.url,
    ...filters,
  });

  if (!data) {
    throw new Error(`The documents of ${team.url} were not returned: ${JSON.stringify(result)}`);
  }

  return {
    titles: data.data.map((document) => document.title).sort(),
    stats: data.stats,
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

test.describe("whose documents are listed", () => {
  test("a team lists its members' documents and none from another team", async () => {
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

  test("a document sent to someone stays out of their own team's list and inbox count", async () => {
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

  test("someone outside the team gets nothing", async () => {
    const { user: owner, team } = await seedUser();
    const { user: outsider, team: outsiderTeam } = await seedUser();

    await seedDraftDocument(owner, team.id, []);

    const outsiderApi = await apiSignInAs(outsider, outsiderTeam);
    const { data } = await fateDocuments(outsiderApi, { teamUrl: team.url });

    expect(data).toBeNull();
  });

  test("a signed-out caller is refused", async () => {
    const { team } = await seedUser();

    const { result } = await fateDocuments(await newAnonymousApi(), { teamUrl: team.url });

    expect(fateErrorCode(result)).toBe("UNAUTHORIZED");
  });

  test("a deleted document is neither listed nor counted", async () => {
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
});

test.describe("document visibility", () => {
  test("each role sees the documents its visibility allows, searching or not", async () => {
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

  test("a member sees an admin-only document they own or receive", async () => {
    const { team, owner, member } = await seedTeamWithRoles();

    await seedPendingDocument(member, team.id, [owner], adminOnly("Owned"));
    await seedPendingDocument(owner, team.id, [member], adminOnly("Received"));
    await seedPendingDocument(owner, team.id, [owner], adminOnly("Hidden"));

    expect((await readDocuments(member, team)).titles).toEqual(["Owned", "Received"]);
  });
});

test.describe("team email", () => {
  test("documents sent to the team email are listed, but not someone else's drafts to it", async () => {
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

  test("filtering by sender leaves out what the team email received", async () => {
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
});

test.describe("status filter", () => {
  test("each status lists only its own documents", async () => {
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

  test("expired leaves out recipients who signed, only get a copy, or belong to a rejected document", async () => {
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

const rejectEnvelope = async (envelopeId: string) => {
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, envelopeId));
};
