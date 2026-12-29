import { setEmailSender } from "@graffiti/email/mailer";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import {
  DocumentSigningOrder,
  DocumentStatus,
  IssueStatus,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import {
  documentMetas,
  envelopes,
  issueComments,
  issues,
  notifications,
  recipients,
  estateMembers,
} from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { rejectDocumentWithToken } from "../../tools/esignature/signing/reject-document-with-token.server";
import {
  assertAccepted,
  completeSigning,
  findFields,
  seedEditorDocument,
  sendDocument,
  signatureAt,
  signField,
} from "../../tools/esignature/testing/editor-document.server";
import { reportQuietIssues } from "../../tools/issues/report-quiet.server";
import { declineToBid, submitBid } from "../../tools/tenders/bids.server";
import { recordEvent } from "../events/record-event";
import { callFateAs, refusalCodeOf } from "../fate/call-fate-as";
import { runJobsInProcess } from "../jobs/run-jobs-in-process";
import { takeUpInvite } from "../team/pending-invite";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const bidTokens = new Map<string, string>();

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
  setConfigSource(() => ({ ENCRYPTION_KEY: "secret", VITE_DOCUMENT_SIZE_UPLOAD_LIMIT: 1 }));
  setStorageProvider({
    uploadFile: async ({ name }) => ({ key: `${crypto.randomUUID()}/${name}` }),
    getFile: async () => null,
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const ZBell = z.object({
  asks: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      thingKey: z.string(),
      title: z.string(),
      reason: z.string(),
      action: z.string(),
      href: z.string(),
      unreadIds: z.array(z.number()),
    }),
  ),
  rows: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      kind: z.string(),
      actorName: z.string().nullable(),
      title: z.string(),
      sentence: z.string(),
      detail: z.string().nullable(),
      href: z.string().nullable(),
      unreadIds: z.array(z.number()),
    }),
  ),
});

const SELECT = ["id", "asks", "rows"];

/** What someone's bell shows. */
const openBell = async (userId: number) => {
  const result = await callFateAs(userId, {
    kind: "query",
    name: "notifications",
    select: SELECT,
  });

  if (!result.ok) {
    throw new Error(result.error.message);
  }

  return ZBell.parse(result.data);
};

const bellOf = async (userId: number) => (await openBell(userId)).rows;

const asksOf = async (userId: number) => (await openBell(userId)).asks;

const kindsFor = async (userId: number) => (await bellOf(userId)).map(({ kind }) => kind);

const act = async (userId: number, name: string, input: object) => {
  const result = await callFateAs(userId, { kind: "mutation", name, input, select: ["id"] });

  if (!result.ok) {
    throw new Error(`${name}: ${result.error.message}`);
  }

  return z.object({ id: z.coerce.string() }).parse(result.data).id;
};

/** An estate whose agent gets its new issues. */
const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const agent = await seedTeamMember({
    estateId: team.id,
    name: "Agent Example",
    role: EstateMemberRole.AGENT,
  });
  const council = await seedTeamMember({
    estateId: team.id,
    name: "Council Example",
    role: EstateMemberRole.COUNCIL,
  });

  await act(admin.id, "team.updateSettings", {
    estateId: team.id,
    data: { issueOwnerId: agent.id },
  });

  return { admin, agent, council, estateId: team.id };
};

type Estate = Awaited<ReturnType<typeof seedEstate>>;

/** An issue the council member opened for the agent. */
const openIssue = async ({ council }: Estate, title = "Fix the gate") =>
  await act(council.id, "issue.create", { title });

const comment = async (userId: number, id: string, text: string) =>
  await act(userId, "issue.comment", { id, text, fileIds: [] });

describe("an issue", () => {
  it("rings whoever is given it, and not whoever opened it", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    expect(await bellOf(estate.agent.id)).toMatchObject([
      {
        id: `issue:${id}`,
        source: "issues",
        kind: "issues.opened",
        actorName: "Council Example",
        title: "Fix the gate",
        sentence: "{actor} opened {target} for you",
        unreadIds: [expect.any(Number)],
      },
    ]);
    expect(await bellOf(estate.council.id)).toEqual([]);
    expect(await bellOf(estate.admin.id)).toEqual([]);
  });

  it("is one row, saying the last thing that happened and what was said", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    await comment(estate.council.id, id, "It’s stuck");
    await comment(estate.council.id, id, "Still stuck");

    const [row, ...others] = await bellOf(estate.agent.id);

    expect(row).toMatchObject({ kind: "issues.commented", detail: "Still stuck" });
    expect(row.unreadIds).toHaveLength(3);
    expect(others).toEqual([]);
  });

  it("rings everyone who commented on it before", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    await comment(estate.admin.id, id, "Call them");

    expect(await kindsFor(estate.admin.id)).toEqual([]);

    await comment(estate.agent.id, id, "Called");

    expect(await kindsFor(estate.admin.id)).toEqual(["issues.commented"]);
    expect(await kindsFor(estate.council.id)).toEqual(["issues.commented"]);
  });

  it("rings only its owner when it goes quiet", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    await db
      .update(issues)
      .set({
        lastUpdateAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
      })
      .where(eq(issues.id, id));
    await reportQuietIssues(new Date());

    expect(await kindsFor(estate.agent.id)).toEqual(["issues.quiet"]);
    expect(await bellOf(estate.council.id)).toEqual([]);
  });

  it("says nothing of a comment that was deleted", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    await comment(estate.council.id, id, "Wrong issue");

    const [{ sourceId }] = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.thingId, id), eq(notifications.kind, "issues.commented")));

    await act(estate.council.id, "issue.deleteComment", { id, commentId: sourceId });

    const rows = await bellOf(estate.agent.id);

    expect(rows.map(({ kind }) => kind)).toEqual(["issues.opened"]);
    expect(JSON.stringify(rows)).not.toContain("Wrong issue");
  });
});

describe("tagging someone in an update", () => {
  it("rings them once, whether or not they follow the issue, and nobody for tagging themselves", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    await comment(
      estate.council.id,
      id,
      "@Agent Example and @admin example, please look. @Council Example",
    );

    for (const { id: userId } of [estate.agent, estate.admin]) {
      expect((await bellOf(userId))[0]).toMatchObject({
        kind: "issues.mentioned",
        sentence: "{actor} mentioned you on {target}",
        actorName: "Council Example",
        detail: "@Agent Example and @admin example, please look. @Council Example",
      });
    }

    // The agent was also given the issue.
    expect((await bellOf(estate.agent.id))[0].unreadIds).toHaveLength(2);
    expect((await bellOf(estate.admin.id))[0].unreadIds).toHaveLength(1);
    expect(await bellOf(estate.council.id)).toEqual([]);
  });

  it("rings only whoever an edit adds", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    await comment(estate.agent.id, id, "@Council Example look");

    const [{ sourceId }] = await db.select().from(notifications).where(isMention(id));

    await act(estate.agent.id, "issue.editComment", {
      commentId: sourceId,
      text: "@Council Example and @Admin Example look",
    });

    expect((await bellOf(estate.council.id))[0].unreadIds).toHaveLength(1);
    expect(await bellOf(estate.admin.id)).toMatchObject([
      { kind: "issues.mentioned", actorName: "Agent Example", title: "Fix the gate" },
    ]);
  });

  it("rings nobody outside the estate, nor anyone who left it", async () => {
    const estate = await seedEstate();
    const { user: outsider } = await seedUser({ name: "Outside Example" });
    const id = await openIssue(estate);

    await db
      .update(estateMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(estateMembers.userId, estate.admin.id));
    await comment(estate.council.id, id, "@Outside Example @Admin Example hello");

    const told = await db.select().from(notifications).where(isMention(id));

    expect(outsider.name).toBe("Outside Example");
    expect(told).toEqual([]);
  });

  it("takes it back when the comment is deleted", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);

    await comment(estate.agent.id, id, "@Admin Example look");

    const [{ sourceId }] = await db.select().from(notifications).where(isMention(id));

    await act(estate.agent.id, "issue.deleteComment", { commentId: sourceId });

    expect(await bellOf(estate.admin.id)).toEqual([]);
  });
});

const isMention = (issueId: string) =>
  and(eq(notifications.thingId, issueId), eq(notifications.kind, "issues.mentioned"));

/** A contract sent to a council member and then someone outside, in order unless told otherwise. */
const sendContract = async (signingOrder: DocumentSigningOrder, isCouncilFirst = true) => {
  const document = await seedEditorDocument([[signatureAt(5)], [signatureAt(50)]]);
  const { owner, team, envelopeId, signers } = document;
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
  const [first, second] = signers;

  await db
    .update(recipients)
    .set({
      email: council.email,
      userId: council.id,
    })
    .where(eq(recipients.id, (isCouncilFirst ? first : second).id));

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
    }),
    "envelope",
  );

  await db
    .update(documentMetas)
    .set({
      signingOrder,
    })
    .where(eq(documentMetas.id, envelope.documentMetaId));
  assertAccepted(await sendDocument(document));

  return { owner, council, estateId: team.id, envelopeId, first, second };
};

/** Signs as someone outside, who needs no account. */
const sign = async ({ id, token }: { id: number; token: string }, envelopeId: string) => {
  const field = assertFound(
    (await findFields(envelopeId)).find(({ recipientId }) => recipientId === id),
    "field",
  );

  await signField(token, field.id, { type: "SIGNATURE", value: "Casey" });
  await completeSigning(token, envelopeId);
};

describe("a contract", () => {
  it("rings a signer when their turn comes, and its sender as it's signed", async () => {
    const contract = await sendContract(DocumentSigningOrder.SEQUENTIAL, false);

    expect(await asksOf(contract.council.id)).toEqual([]);

    await sign(contract.first, contract.envelopeId);

    expect(await asksOf(contract.council.id)).toMatchObject([
      {
        source: "esignature",
        thingKey: `contract:${contract.envelopeId}`,
        reason: "Your turn to sign",
        action: "Sign",
        href: `/sign/${contract.second.token}`,
        unreadIds: [expect.any(Number)],
      },
    ]);
    expect(await bellOf(contract.council.id)).toEqual([]);
    expect(await asksOf(contract.owner.id)).toEqual([]);
    expect(await kindsFor(contract.owner.id)).toEqual(["esignature.signed"]);
  });

  it("tells its sender once that everyone signed, though that also finishes its issue", async () => {
    const contract = await sendContract(DocumentSigningOrder.PARALLEL);

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.COMPLETED,
      })
      .where(eq(envelopes.id, contract.envelopeId));
    await db.transaction(async (tx) => {
      await recordEvent(tx, {
        kind: "esignature.completed",
        estateId: contract.estateId,
        actor: null,
        thingId: contract.envelopeId,
        data: { title: "Lift contract" },
      });
    });

    const [issue] = await db.select().from(issues).where(eq(issues.estateId, contract.estateId));

    expect(issue.status).toBe(IssueStatus.DONE);
    expect(await kindsFor(contract.owner.id)).toEqual(["esignature.completed"]);
  });

  it("tells someone once when everyone signs at the same time", async () => {
    const contract = await sendContract(DocumentSigningOrder.PARALLEL);

    await sign(contract.second, contract.envelopeId);

    const [ask, ...others] = await asksOf(contract.council.id);

    expect(ask.unreadIds).toHaveLength(1);
    expect(others).toEqual([]);
  });

  it("asks a signer until they've signed, though they've read that it's their turn", async () => {
    const { council, first } = await sendContract(DocumentSigningOrder.PARALLEL);
    const [{ unreadIds }] = await asksOf(council.id);

    await act(council.id, "notifications.read", { ids: unreadIds });

    expect(await asksOf(council.id)).toMatchObject([{ unreadIds: [] }]);

    await db
      .update(recipients)
      .set({
        signingStatus: SigningStatus.SIGNED,
      })
      .where(eq(recipients.id, first.id));

    expect(await openBell(council.id)).toEqual({ asks: [], rows: [] });
  });

  it("asks nothing once the signer's time ran out or the contract is deleted", async () => {
    const expired = await sendContract(DocumentSigningOrder.PARALLEL);

    await db
      .update(recipients)
      .set({
        expiresAt: new Date(Date.now() - 60_000),
      })
      .where(eq(recipients.id, expired.first.id));

    expect(await asksOf(expired.council.id)).toEqual([]);

    const deleted = await sendContract(DocumentSigningOrder.PARALLEL);

    await db
      .update(envelopes)
      .set({
        deletedAt: new Date(),
      })
      .where(eq(envelopes.id, deleted.envelopeId));

    expect(await asksOf(deleted.council.id)).toEqual([]);
  });

  it("gives a signing link to nobody but its signer", async () => {
    const { council, owner, estateId, first } = await sendContract(DocumentSigningOrder.PARALLEL);
    const other = await seedTeamMember({ estateId, role: EstateMemberRole.COUNCIL });

    expect(await asksOf(council.id)).toHaveLength(1);

    for (const userId of [owner.id, other.id]) {
      expect(JSON.stringify(await openBell(userId))).not.toContain(first.token);
    }
  });

  it("tells its sender and its signers that someone refused, with the reason", async () => {
    const { owner, council, envelopeId, second } = await sendContract(
      DocumentSigningOrder.PARALLEL,
    );

    await rejectDocumentWithToken({
      token: second.token,
      id: { type: "envelopeId", id: envelopeId },
      reason: "Wrong price",
    });

    for (const userId of [owner.id, council.id]) {
      expect((await bellOf(userId))[0]).toMatchObject({
        kind: "esignature.refused",
        detail: "Wrong price",
      });
    }

    expect(await asksOf(council.id)).toEqual([]);
  });
});

/** A tender from the agent, with the token its one vendor bids with. */
const openTender = async ({ agent }: Estate) => {
  const email = seedTestEmail();

  setEmailSender(async ({ to, html }) => {
    const token = /\/bid\/([\w-]+)/.exec(html)?.[1];

    if (token) {
      bidTokens.set(to[0].email, token);
    }

    return { ok: true };
  });

  const id = await act(agent.id, "tender.create", {
    title: "Lift maintenance",
    description: "",
    closesAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    vendors: [{ name: "Up Example", email }],
  });

  return { id, token: bidTokens.get(email) ?? "" };
};

describe("a tender", () => {
  it("rings whoever opened it about a bid without saying whose it is, and nobody else", async () => {
    const estate = await seedEstate();
    const { id, token } = await openTender(estate);

    expect(await bellOf(estate.agent.id)).toEqual([]);

    await submitBid(token, {
      name: "price.pdf",
      bytes: new TextEncoder().encode("%PDF-1.7 price"),
      uen: "201912345K",
    });

    const rows = await bellOf(estate.agent.id);

    expect(rows).toMatchObject([{ id: `tender:${id}`, kind: "tenders.bid", actorName: null }]);
    expect(JSON.stringify(rows)).not.toContain("Up Example");
    expect(await bellOf(estate.admin.id)).toEqual([]);
  });

  it("rings when it closes, and not before", async () => {
    const estate = await seedEstate();
    const { id, token } = await openTender(estate);

    await declineToBid(token);

    expect(await kindsFor(estate.agent.id)).toEqual(["tenders.declined"]);

    const rows = await db.select().from(notifications).where(eq(notifications.thingId, id));
    const closing = assertFound(
      rows.find(({ kind }) => kind === "tenders.closed"),
      "closing",
    );

    // Nobody can read it early either.
    await act(estate.agent.id, "notifications.read", { ids: [closing.id] });
    await db
      .update(notifications)
      .set({
        at: sql`now() at time zone 'UTC'`,
      })
      .where(eq(notifications.id, closing.id));

    const [row] = await bellOf(estate.agent.id);

    expect(row.kind).toBe("tenders.closed");
    expect(row.unreadIds).toContain(closing.id);
  });
});

/** The post of an issue the council member opened, as the agent sees it. */
const findPost = async ({ agent }: Estate, title: string) => {
  const result = await callFateAs(agent.id, {
    kind: "query",
    name: "feed",
    select: ["posts.id", "posts.events"],
  });
  const { posts } = z
    .object({
      posts: z.object({
        items: z.array(
          z.object({
            node: z.object({
              id: z.string(),
              events: z.array(z.object({ title: z.string() })),
            }),
          }),
        ),
      }),
    })
    .parse(result.ok ? result.data : null);

  return assertFound(
    posts.items.find(({ node }) => node.events.some((event) => event.title === title)),
    "post",
  ).node.id;
};

describe("a post on home", () => {
  it("rings whoever it's about for a reaction, until it's taken back", async () => {
    const estate = await seedEstate();

    await openIssue(estate, "Fix the lift");

    const id = await findPost(estate, "Fix the lift");

    await act(estate.agent.id, "feedPost.react", { id, emoji: "🎉", isOn: true });
    await act(estate.agent.id, "feedPost.react", { id, emoji: "🎉", isOn: true });

    const [row] = await bellOf(estate.council.id);

    expect(row).toMatchObject({
      source: "feed",
      sentence: "{actor} reacted 🎉 to {target}",
      title: "Fix the lift",
      href: `/?post=${id}`,
    });
    expect(row.unreadIds).toHaveLength(1);

    await act(estate.agent.id, "feedPost.react", { id, emoji: "🎉", isOn: false });

    expect(await bellOf(estate.council.id)).toEqual([]);
  });

  it("rings a comment's author for a reaction to it, until the comment is deleted", async () => {
    const estate = await seedEstate();

    await openIssue(estate, "Fix the lift");

    const id = await findPost(estate, "Fix the lift");

    await act(estate.agent.id, "feedPost.comment", { id, text: "On it" });

    const [comment] = await db
      .select()
      .from(issueComments)
      .where(eq(issueComments.authorId, estate.agent.id));
    const reaction = { id, commentId: comment.id, emoji: "🎉", isOn: true };
    const findRung = async () =>
      (await bellOf(estate.agent.id)).filter(({ kind }) => kind === "feed.commentReacted");

    await act(estate.agent.id, "feedPost.reactToComment", reaction);
    expect(await findRung()).toEqual([]);

    await act(estate.council.id, "feedPost.reactToComment", reaction);
    expect(await findRung()).toMatchObject([
      {
        actorName: "Council Example",
        sentence: "{actor} reacted 🎉 to your comment on {target}",
        title: "Fix the lift",
        href: `/?post=${id}`,
      },
    ]);

    await act(estate.agent.id, "issue.deleteComment", { commentId: comment.id });
    expect(await findRung()).toEqual([]);
  });
});

describe("the team", () => {
  it("tells its admins who joined and who left", async () => {
    const { admin, agent, council, estateId } = await seedEstate();
    const { user: newcomer } = await seedUser({ name: "Newcomer Example" });

    await db.transaction(async (tx) => {
      await takeUpInvite(tx, {
        invite: {
          email: newcomer.email,
          estateId,
          role: EstateMemberRole.COUNCIL,
          isAdmin: false,
          vendorId: null,
        },
        userId: newcomer.id,
      });
    });

    expect(await bellOf(admin.id)).toMatchObject([
      { kind: "people.joined", actorName: "Newcomer Example" },
    ]);
    expect(await bellOf(agent.id)).toEqual([]);

    const secondAdmin = await seedTeamMember({ estateId, name: "Second Example" });

    await db
      .update(estateMembers)
      .set({
        isAdmin: true,
      })
      .where(eq(estateMembers.userId, secondAdmin.id));

    const member = assertFound(
      await db.query.estateMembers.findFirst({
        where: eq(estateMembers.userId, council.id),
      }),
      "member",
    );

    await act(admin.id, "team.deleteMembers", { estateId, memberIds: [member.id] });

    expect(await bellOf(secondAdmin.id)).toMatchObject([
      { kind: "people.left", title: "Council Example", actorName: "Admin Example" },
    ]);
    expect(await kindsFor(admin.id)).toEqual(["people.joined"]);
  });
});

describe("reading", () => {
  it("clears someone's own, and leaves everyone else's", async () => {
    const estate = await seedEstate();
    const stranger = await seedEstate();

    await openIssue(estate);

    const [{ unreadIds }] = await bellOf(estate.agent.id);

    for (const userId of [estate.council.id, stranger.admin.id]) {
      await act(userId, "notifications.read", { ids: unreadIds });
    }

    expect((await bellOf(estate.agent.id))[0].unreadIds).toEqual(unreadIds);

    await act(estate.agent.id, "notifications.read", { ids: unreadIds });

    expect((await bellOf(estate.agent.id))[0].unreadIds).toEqual([]);
  });

  it("answers with the bell as it is now, for whoever asks for it", async () => {
    const estate = await seedEstate();
    const id = await openIssue(estate);
    const [{ unreadIds }] = await bellOf(estate.agent.id);

    const result = await callFateAs(estate.agent.id, {
      kind: "mutation",
      name: "notifications.read",
      input: { ids: unreadIds },
      select: ["rows"],
    });

    expect(result).toMatchObject({
      ok: true,
      data: { rows: [{ id: `issue:${id}`, title: "Fix the gate", unreadIds: [] }] },
    });
  });

  it("gives nobody another person's bell", async () => {
    const estate = await seedEstate();

    await openIssue(estate);

    const result = await callFateAs(estate.council.id, {
      kind: "byId",
      type: "Notifications",
      ids: [String(estate.agent.id)],
      select: SELECT,
    });

    expect(JSON.stringify(result)).not.toContain("Fix the gate");
  });

  it("is refused to someone signed out", async () => {
    const result = await callFateAs(null, {
      kind: "mutation",
      name: "notifications.read",
      input: { ids: [1] },
      select: ["id"],
    });

    expect(refusalCodeOf(result)).toBe("UNAUTHORIZED");
  });
});
