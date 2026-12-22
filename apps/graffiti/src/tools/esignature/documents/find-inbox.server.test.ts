import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDraftDocument,
  seedPendingDocument,
} from "../../../../db/seed/documents";
import { seedTeam, seedTeamMember } from "../../../../db/seed/teams";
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

type InboxArgs = {
  query?: string;
  status?: string;
  page?: number;
  perPage?: number;
};

const callInbox = async (userId: number | null, args: InboxArgs) =>
  await callFateAs(userId, {
    kind: "query",
    name: "inbox",
    args,
    select: ["count", "rows.envelopeId", "rows.title", "rows.recipients"],
  });

const ZInbox = z.object({
  ok: z.literal(true),
  data: z.object({
    count: z.number(),
    rows: z.object({
      items: z.array(
        z.object({
          node: z.object({
            title: z.string(),
            recipients: z.string(),
          }),
        }),
      ),
    }),
  }),
});

const readInbox = async (userId: number, args: InboxArgs = {}) => {
  const { data } = ZInbox.parse(await callInbox(userId, args));

  return {
    count: data.count,
    rows: data.rows.items.map(({ node }) => node),
  };
};

const inboxTitles = async (userId: number, args: InboxArgs = {}) =>
  (await readInbox(userId, args)).rows.map(({ title }) => title).sort();

const titled = (title: string) => ({
  createDocumentOptions: {
    title,
  },
});

describe("inbox", () => {
  it("refuses a signed-out caller", async () => {
    expect(refusalCodeOf(await callInbox(null, {}))).toBe("UNAUTHORIZED");
  });

  it("lists a document to its recipient only, even for someone who knows the title", async () => {
    const { user: sender, team } = await seedUser();
    const { user: recipient } = await seedUser();
    const { user: other } = await seedUser();

    await seedPendingDocument(sender, team.id, [recipient], titled("Confidential merger"));
    await seedCompletedDocument(sender, team.id, [recipient], titled("Confidential severance"));

    expect(await inboxTitles(recipient.id, { query: "Confidential" })).toEqual([
      "Confidential merger",
      "Confidential severance",
    ]);

    for (const status of ["PENDING", "COMPLETED", undefined]) {
      expect(await readInbox(other.id, { query: "Confidential", status })).toEqual({
        count: 0,
        rows: [],
      });
    }
  });

  it("leaves out documents the user only gets a copy of", async () => {
    const { user: sender, team } = await seedUser();
    const { user: recipient } = await seedUser();
    const copy = await seedPendingDocument(sender, team.id, [recipient], titled("Copy"));

    await db
      .update(recipients)
      .set({
        role: RecipientRole.CC,
      })
      .where(eq(recipients.envelopeId, copy.id));
    await seedPendingDocument(sender, team.id, [recipient], titled("To sign"));

    expect(await inboxTitles(recipient.id)).toEqual(["To sign"]);
    expect(await inboxTitles(recipient.id, { query: "Copy" })).toEqual([]);
  });

  it("leaves out a team's documents for its owner and admins who aren't recipients", async () => {
    const { team, owner } = await seedTeam();
    const admin = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });

    await seedPendingDocument(owner, team.id, ["outside@test.graffiti.test"]);
    await seedCompletedDocument(owner, team.id, ["outside@test.graffiti.test"]);

    expect(await inboxTitles(admin.id)).toEqual([]);
    expect(await inboxTitles(owner.id)).toEqual([]);
  });

  it("hides the other recipients' signing tokens", async () => {
    const { user: sender, team } = await seedUser();
    const { user: recipient } = await seedUser();
    const { user: other } = await seedUser();

    await seedPendingDocument(sender, team.id, [recipient, other]);

    const { rows } = await readInbox(recipient.id);
    const shown: unknown = JSON.parse(rows[0].recipients);

    expect(shown).toHaveLength(2);
    expect(shown).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          email: recipient.email,
          token: expect.stringMatching(/.+/),
        }),
        expect.objectContaining({ email: other.email, token: "" }),
      ]),
    );
  });

  it("takes wildcards in a search without widening whose documents it finds", async () => {
    const { user: sender, team } = await seedUser();
    const { user: victim } = await seedUser();
    const { user: attacker } = await seedUser();

    await seedPendingDocument(sender, team.id, [victim], titled("Victim Alpha Report"));
    await seedCompletedDocument(sender, team.id, [victim], titled("Victim Beta Report"));
    await seedPendingDocument(sender, team.id, [attacker], titled("Attacker Own Report"));

    expect(await inboxTitles(victim.id, { query: "%" })).toEqual([
      "Victim Alpha Report",
      "Victim Beta Report",
    ]);
    expect(await inboxTitles(victim.id, { query: "Victim _lpha%" })).toEqual([
      "Victim Alpha Report",
    ]);

    for (const query of ["%", "_", "%%%", "%Report%"]) {
      expect(await inboxTitles(attacker.id, { query }), query).toEqual(["Attacker Own Report"]);
    }

    for (const query of ["Victim%", "Victim _lpha%", "%victim%"]) {
      expect(await inboxTitles(attacker.id, { query }), query).toEqual([]);
    }

    expect(await inboxTitles(attacker.id, { query: "\\" })).not.toContain("Victim Alpha Report");

    for (const status of ["COMPLETED", "REJECTED", "CANCELLED"]) {
      expect(await inboxTitles(attacker.id, { query: "%", status }), status).toEqual([]);
    }
  });

  it("searches the title and nothing else", async () => {
    const { user: sender, team } = await seedUser({ name: "Sender Person" });
    const { user: recipient } = await seedUser();

    await seedPendingDocument(sender, team.id, ["zebra@test.graffiti.test", recipient], {
      createDocumentOptions: { title: "Plain Title", externalId: "ext-hidden-identifier" },
    });

    expect(await inboxTitles(recipient.id, { query: "Plain" })).toEqual(["Plain Title"]);

    for (const query of ["ext-hidden", sender.email, "Sender Person", "zebra"]) {
      expect(await inboxTitles(recipient.id, { query }), query).toEqual([]);
    }
  });

  it("leaves out deleted documents, drafts and templates", async () => {
    const { user: sender, team } = await seedUser();
    const { user: recipient } = await seedUser();

    await seedPendingDocument(sender, team.id, [recipient], {
      createDocumentOptions: { title: "Deleted", deletedAt: new Date() },
    });
    await seedDraftDocument(sender, team.id, [recipient], titled("Draft"));
    await seedPendingDocument(sender, team.id, [recipient], {
      createDocumentOptions: { title: "Template", type: EnvelopeType.TEMPLATE },
    });
    await seedPendingDocument(sender, team.id, [recipient], titled("Visible"));

    expect(await inboxTitles(recipient.id)).toEqual(["Visible"]);

    for (const query of ["Deleted", "Draft", "Template"]) {
      expect(await inboxTitles(recipient.id, { query }), query).toEqual([]);
    }
  });

  it("filters by exactly one status, and leaves cancelled documents out without a filter", async () => {
    const { user: sender, team } = await seedUser();
    const { user: recipient } = await seedUser();

    await seedPendingDocument(sender, team.id, [recipient], titled("Pending"));
    await seedCompletedDocument(sender, team.id, [recipient], titled("Completed"));
    await seedCancelledDocument(sender, team.id, [recipient], titled("Cancelled"));
    await seedPendingDocument(sender, team.id, [recipient], {
      createDocumentOptions: { title: "Rejected", status: DocumentStatus.REJECTED },
    });

    expect(await inboxTitles(recipient.id)).toEqual(["Completed", "Pending", "Rejected"]);
    expect(await inboxTitles(recipient.id, { status: "PENDING" })).toEqual(["Pending"]);
    expect(await inboxTitles(recipient.id, { status: "COMPLETED" })).toEqual(["Completed"]);
    expect(await inboxTitles(recipient.id, { status: "CANCELLED" })).toEqual(["Cancelled"]);
    expect(await inboxTitles(recipient.id, { status: "REJECTED" })).toEqual(["Rejected"]);
  });

  it("refuses other statuses and pages out of range", async () => {
    const { user } = await seedUser();

    for (const args of [
      ...["DRAFT", "EXPIRED", "INBOX", "ALL", "pending", "draft", ""].map((status) => ({ status })),
      { perPage: 101 },
      { perPage: 0 },
      { page: 0 },
    ]) {
      expect(refusalCodeOf(await callInbox(user.id, args)), JSON.stringify(args)).toBe(
        "INVALID_BODY",
      );
    }
  });
});
