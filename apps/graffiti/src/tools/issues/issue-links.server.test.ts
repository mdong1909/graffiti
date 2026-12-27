import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import {
  envelopeItems,
  envelopes,
  events,
  feedPosts,
  issues,
  issueTenders,
  estateGlobalSettings,
  estateMembers,
  estates,
  tenderBids,
  tenderInvites,
  tenders,
} from "../../../db/schema/index";
import { seedPendingDocument } from "../../../db/seed/documents";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { recordEvent } from "../../server/events/record-event";
import { RECORDING_TIME } from "../../server/events/recording-time";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { recordCompleted } from "../esignature/pdf/record-completed.server";
import { rejectDocumentWithToken } from "../esignature/signing/reject-document-with-token.server";
import { followContractsAndTenders } from "./follow-contracts-and-tenders.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document", "send.document.cancelled.emails"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const LONG_AGO = new Date("2026-01-01T00:00:00Z");

const ZIssue = z.object({
  id: z.string(),
  status: z.string(),
  updatedAt: z.number(),
  news: z.string(),
  activity: z.object({
    entries: z.array(z.object({ kind: z.string(), text: z.string() })),
    tenders: z.array(z.object({ id: z.string(), bidCount: z.number(), isClosed: z.boolean() })),
    contracts: z.array(z.object({ id: z.string(), status: z.string(), signerCount: z.number() })),
  }),
});

const SELECT = Object.keys(ZIssue.shape);

const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const council = await seedTeamMember({
    estateId: team.id,
    name: "Council Example",
    role: EstateMemberRole.COUNCIL,
  });

  return { admin, council, estateId: team.id };
};

type Estate = Awaited<ReturnType<typeof seedEstate>>;

const seedContract = async ({ admin, estateId }: Estate, title: string) => {
  const { id, recipients } = await seedPendingDocument(admin, estateId, ["signer@example.com"], {
    createDocumentOptions: { title },
  });
  const { fileId } = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, id),
    }),
    "envelope item",
  );

  return { id, fileId, title, estateId, token: recipients[0].token };
};

type Contract = Awaited<ReturnType<typeof seedContract>>;

/** What sealing does once everyone has signed. */
const complete = async ({ id }: Contract) => {
  await db.transaction(async (tx) => {
    await setEnvelopeStatus(tx, id, DocumentStatus.COMPLETED);
    await recordCompleted(tx, { envelopeId: id, previousStatus: DocumentStatus.PENDING });
  });
};

const refuse = async ({ id, token }: Contract) =>
  await rejectDocumentWithToken({
    id: { type: "envelopeId", id },
    token,
    reason: "Too dear",
  });

const setEnvelopeStatus = async (
  tx: Pick<typeof db, "update">,
  id: string,
  status: DocumentStatus,
) => {
  await tx
    .update(envelopes)
    .set({
      status,
    })
    .where(eq(envelopes.id, id));
};

/** Reports what sending a contract does. */
const send = async (senderId: number, { id, title, estateId }: Contract) => {
  await db.transaction(async (tx) => {
    await recordEvent(tx, {
      kind: "esignature.sent",
      estateId,
      actor: { userId: senderId },
      thingId: id,
      data: { title, signerCount: 1 },
    });
  });
};

const findTeamIssues = async (estateId: number) =>
  await db.query.issues.findMany({
    where: eq(issues.estateId, estateId),
    orderBy: (issue, { asc }) => asc(issue.number),
  });

const seedTender = async (
  { admin, estateId }: Estate,
  closesAt = new Date(Date.now() + 24 * 60 * 60 * 1000),
) => {
  const [tender] = await db
    .insert(tenders)
    .values({
      estateId,
      createdById: admin.id,
      title: "Lobby painting",
      description: "",
      closesAt,
    })
    .returning();

  return tender;
};

const seedInvites = async (
  tenderId: string,
  { bidders, others }: { bidders: number; others: number },
) => {
  const invites = await db
    .insert(tenderInvites)
    .values(
      Array.from({ length: bidders + others }, (_, index) => ({
        tenderId,
        vendorName: `Vendor ${index}`,
        email: `vendor-${index}@example.com`,
        tokenHash: `${tenderId}-${index}`,
      })),
    )
    .returning();

  if (bidders > 0) {
    await db.insert(tenderBids).values(
      invites.slice(0, bidders).map(({ id }, index) => ({
        inviteId: id,
        storageKey: `sealed-${index}`,
        fileName: `sealed-${index}.pdf`,
        size: 1,
        submittedAt: new Date(),
      })),
    );
  }
};

const reportBid = async (estateId: number, tenderId: string) => {
  await db.transaction(async (tx) => {
    await recordEvent(tx, {
      kind: "tenders.bid",
      estateId,
      actor: null,
      thingId: tenderId,
      data: { title: "Lobby painting" },
    });
  });
};

const mutate = async (userId: number, name: string, input: unknown) =>
  await callFateAs(userId, { kind: "mutation", name: `issue.${name}`, input, select: SELECT });

const change = async (userId: number, name: string, input: unknown) => {
  const result = await mutate(userId, name, input);

  if (!result.ok) {
    throw new Error(result.error.message);
  }

  return ZIssue.parse(result.data);
};

const open = async (userId: number) => await change(userId, "create", { title: "Pick a painter" });

/** What the open issue asks for every 30 seconds. */
const REFRESHED = ["id", "updatedAt", "isUnread", "activity"];

const readFields = async (userId: number, id: string, select: Array<string>) =>
  await callFateAs(userId, { kind: "query", name: "issue", args: { id }, select });

const read = async (userId: number, id: string) => {
  const result = await readFields(userId, id, SELECT);

  return ZIssue.parse(result.ok ? result.data : null);
};

const makeLastUpdateOld = async (id: string) => {
  await db
    .update(issues)
    .set({
      lastUpdateAt: LONG_AGO,
    })
    .where(eq(issues.id, id));
};

describe("a contract on an issue", () => {
  it("closes it once everyone has signed, and the issue says why", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");
    const { id } = await open(estate.council.id);
    const linked = await change(estate.council.id, "addFile", { id, fileId: contract.fileId });

    expect(linked).toMatchObject({
      status: "TODO",
      news: "Council Example added Painting contract to it",
      activity: { contracts: [{ id: contract.fileId, status: "PENDING", signerCount: 1 }] },
    });

    await complete(contract);

    const issue = await read(estate.council.id, id);

    expect(issue).toMatchObject({
      status: "DONE",
      news: "Closed it because everyone signed Painting contract",
    });
    expect(issue.activity.entries[0]).toMatchObject({
      kind: "issues.signed",
      text: "Closed it because everyone signed Painting contract",
    });
  });

  it("closes nothing when it was signed before it was linked", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Last year’s contract");

    await complete(contract);

    const { id } = await open(estate.council.id);
    const issue = await change(estate.council.id, "addFile", { id, fileId: contract.fileId });

    expect(issue).toMatchObject({
      status: "TODO",
      activity: { contracts: [{ status: "COMPLETED" }] },
    });
    expect(issue.activity.entries.map(({ kind }) => kind)).toEqual([
      "issues.linked",
      "issues.opened",
    ]);
  });

  it("closes it on refusal before the rejected PDF is sealed", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addFile", { id, fileId: contract.fileId });
    await makeLastUpdateOld(id);
    await refuse(contract);

    const issue = await read(estate.council.id, id);

    expect(issue).toMatchObject({
      status: "DONE",
      news: "Closed it because a signer refused to sign Painting contract",
    });
    expect(issue.updatedAt).toBeGreaterThan(LONG_AGO.getTime());
  });

  it("closes the issue opened by sending when the sender cancels", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");
    await send(estate.admin.id, contract);
    const [{ id }] = await findTeamIssues(estate.estateId);

    await callFateAs(estate.admin.id, {
      kind: "mutation",
      name: "envelope.cancel",
      input: { estateId: estate.estateId, envelopeId: contract.id },
      select: ["id"],
    });

    expect(await read(estate.council.id, id)).toMatchObject({
      status: "DONE",
      news: "Closed it because the signing request for Painting contract was cancelled",
    });
  });

  it("keeps it open while another one is out for signing", async () => {
    const estate = await seedEstate();
    const first = await seedContract(estate, "Painting contract");
    const second = await seedContract(estate, "Scaffolding contract");
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addFile", { id, fileId: first.fileId });
    await change(estate.council.id, "addFile", { id, fileId: second.fileId });

    await refuse(first);
    expect((await read(estate.council.id, id)).status).toBe("TODO");

    await complete(second);
    expect((await read(estate.council.id, id)).status).toBe("DONE");
  });

  it("doesn't close it again once someone reopens it", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addFile", { id, fileId: contract.fileId });
    await complete(contract);
    await change(estate.council.id, "update", { id, status: "DOING" });

    // An admin seals it again.
    await db.transaction(
      async (tx) =>
        await recordCompleted(tx, {
          envelopeId: contract.id,
          previousStatus: DocumentStatus.COMPLETED,
        }),
    );

    expect((await read(estate.council.id, id)).status).toBe("DOING");
  });

  it("says nothing to an issue it was taken off", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addFile", { id, fileId: contract.fileId });
    await change(estate.council.id, "removeFile", { id, fileId: contract.fileId });
    await complete(contract);

    expect(await read(estate.council.id, id)).toMatchObject({
      status: "TODO",
      activity: { contracts: [] },
    });
  });
});

describe("a contract that goes out for signing", () => {
  it("opens an issue in progress for whoever sent it, which the signatures close", async () => {
    const estate = await seedEstate();
    const agent = await seedTeamMember({
      estateId: estate.estateId,
      name: "Agent Example",
      role: EstateMemberRole.AGENT,
    });
    const contract = await seedContract(estate, "Painting contract");

    await send(agent.id, contract);

    const [{ id }] = await findTeamIssues(estate.estateId);
    const result = await callFateAs(agent.id, {
      kind: "query",
      name: "issue",
      args: { id },
      select: ["title", "status", "ownerId", "followers", "isUnread", "news", "activity"],
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        title: "Get Painting contract signed",
        status: "DOING",
        ownerId: agent.id,
        followers: [],
        isUnread: false,
        news: "Agent Example sent Painting contract to 1 signer",
        activity: {
          contracts: [{ id: contract.fileId, status: "PENDING" }],
          entries: [{ kind: "esignature.sent" }, { kind: "issues.opened" }],
        },
      },
    });

    await complete(contract);

    expect((await read(estate.council.id, id)).status).toBe("DONE");
  });

  it("has one post on home, for the issue, sent and signed", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");

    await send(estate.admin.id, contract);
    await complete(contract);

    const posts = await db.query.feedPosts.findMany({
      where: eq(feedPosts.estateId, estate.estateId),
    });

    // The upload of its file is no longer news of its own.
    expect(posts.map(({ thingType }) => thingType)).toEqual(["issue"]);
  });

  it("goes to whoever gets new ones when the sender has just left", async () => {
    const estate = await seedEstate();
    const agent = await seedTeamMember({ estateId: estate.estateId, role: EstateMemberRole.AGENT });
    const contract = await seedContract(estate, "Painting contract");

    await db
      .update(estateMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(estateMembers.userId, agent.id));
    await send(agent.id, contract);

    expect(await findTeamIssues(estate.estateId)).toMatchObject([{ ownerId: estate.admin.id }]);
  });

  it("opens none when an unfinished issue has it already", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addFile", { id, fileId: contract.fileId });
    await send(estate.admin.id, contract);

    expect(await findTeamIssues(estate.estateId)).toHaveLength(1);
    expect((await read(estate.council.id, id)).news).toBe(
      "Admin Example sent Painting contract to 1 signer",
    );
  });

  it("opens one when the only issue that has it is done", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "Painting contract");
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addFile", { id, fileId: contract.fileId });
    await change(estate.council.id, "update", { id, status: "DONE" });
    await makeLastUpdateOld(id);
    await send(estate.admin.id, contract);

    const [done, opened] = await findTeamIssues(estate.estateId);

    expect(done.status).toBe("DONE");
    expect(done.lastUpdateAt.getTime()).toBeGreaterThan(LONG_AGO.getTime());
    expect(opened.status).toBe("DOING");
  });

  it("keeps the issue's title short enough to edit", async () => {
    const estate = await seedEstate();
    const contract = await seedContract(estate, "x".repeat(255));

    await send(estate.admin.id, contract);

    const [{ title }] = await findTeamIssues(estate.estateId);

    expect(title).toHaveLength(255);
    expect(title).toMatch(/^Get x+… signed$/);
  });
});

describe("a tender on an issue", () => {
  it("shows how it stands, and a bid is an update that says nothing of who sent it", async () => {
    const estate = await seedEstate();
    const tender = await seedTender(estate);
    const { id } = await open(estate.council.id);

    await reportBid(estate.estateId, tender.id);

    const linked = await change(estate.council.id, "addTender", { id, tenderId: tender.id });

    expect(linked.activity.tenders).toEqual([{ id: tender.id, bidCount: 0, isClosed: false }]);
    expect(linked.activity.entries.map(({ kind }) => kind)).not.toContain("tenders.bid");

    await makeLastUpdateOld(id);
    await reportBid(estate.estateId, tender.id);

    const issue = await read(estate.council.id, id);

    expect(issue.news).toBe("A sealed bid came in for Lobby painting");
    expect(issue.updatedAt).toBeGreaterThan(LONG_AGO.getTime());
  });

  it("counts the bids of a sealed one, and says nothing else of them", async () => {
    const estate = await seedEstate();
    const [tender, other] = [await seedTender(estate), await seedTender(estate)];
    const { id } = await open(estate.council.id);

    await seedInvites(tender.id, { bidders: 2, others: 1 });
    await seedInvites(other.id, { bidders: 0, others: 2 });
    await change(estate.council.id, "addTender", { id, tenderId: tender.id });
    await change(estate.council.id, "addTender", { id, tenderId: other.id });

    const result = await callFateAs(estate.council.id, {
      kind: "query",
      name: "issue",
      args: { id },
      select: ["activity"],
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        activity: {
          tenders: [
            {
              id: tender.id,
              title: "Lobby painting",
              closesOn: expect.any(String),
              isClosed: false,
              bidCount: 2,
            },
            { id: other.id, bidCount: 0 },
          ],
        },
      },
    });
    expect(JSON.stringify(result)).not.toMatch(/Vendor \d|sealed-\d/);
  });

  it("shows a bid that was on its way in when the tender was linked", async () => {
    const estate = await seedEstate();
    const tender = await seedTender(estate);
    const { id } = await open(estate.council.id);

    // One connection can't hold two transactions, so the link is made inside the bid's, once its `now()` is past.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select now(), pg_sleep(0.02)`);
      await tx.insert(issueTenders).values({
        issueId: id,
        tenderId: tender.id,
        createdAt: RECORDING_TIME,
      });
      await recordEvent(tx, {
        kind: "tenders.bid",
        estateId: estate.estateId,
        actor: null,
        thingId: tender.id,
        data: { title: "Lobby painting" },
      });
    });

    expect((await read(estate.council.id, id)).news).toBe(
      "A sealed bid came in for Lobby painting",
    );
  });

  it("still counts as an update after a later comment is deleted", async () => {
    const estate = await seedEstate();
    const tender = await seedTender(estate);
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addTender", { id, tenderId: tender.id });
    await reportBid(estate.estateId, tender.id);

    const { updatedAt } = await read(estate.council.id, id);
    const result = await callFateAs(estate.council.id, {
      kind: "mutation",
      name: "issue.comment",
      input: { id, text: "Oops", fileIds: [] },
      select: ["activity"],
    });
    const { activity } = z
      .object({
        activity: z.object({ entries: z.array(z.object({ id: z.string(), kind: z.string() })) }),
      })
      .parse(result.ok ? result.data : null);
    const comment = assertFound(
      activity.entries.find(({ kind }) => kind === "comment"),
      "comment",
    );

    await change(estate.council.id, "deleteComment", { commentId: comment.id });

    const issue = await read(estate.council.id, id);

    expect(issue.news).toBe("A sealed bid came in for Lobby painting");
    expect(Math.abs(issue.updatedAt - updatedAt)).toBeLessThan(50);
  });

  it("is linked once, however often it's asked", async () => {
    const estate = await seedEstate();
    const tender = await seedTender(estate);
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addTender", { id, tenderId: tender.id });
    await change(estate.council.id, "addTender", { id, tenderId: tender.id });

    const linked = await db.select().from(events).where(eq(events.thingId, id));

    expect(linked.map(({ kind }) => kind)).toEqual(["issues.opened", "issues.linked"]);
  });
});

describe("an open issue as it refreshes", () => {
  it("has the activity the whole issue has, with days in the estate's time zone", async () => {
    const estate = await seedEstate();
    // The 1st in the default time zone, and the 2nd in Auckland.
    const tender = await seedTender(estate, new Date("2099-03-01T13:00:00Z"));
    const contract = await seedContract(estate, "Painting contract");
    const { estateGlobalSettingsId } = assertFound(
      await db.query.estates.findFirst({
        where: eq(estates.id, estate.estateId),
      }),
      "team",
    );

    await db
      .update(estateGlobalSettings)
      .set({
        documentTimezone: "Pacific/Auckland",
      })
      .where(eq(estateGlobalSettings.id, estateGlobalSettingsId));

    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addTender", { id, tenderId: tender.id });
    await change(estate.council.id, "addFile", { id, fileId: contract.fileId });
    await change(estate.council.id, "comment", { id, text: "They can start", fileIds: [] });

    const whole = await readFields(estate.admin.id, id, [
      "id",
      "updatedAt",
      "isUnread",
      "news",
      "activity",
    ]);
    const refreshed = await readFields(estate.admin.id, id, REFRESHED);

    expect(refreshed).toMatchObject({
      ok: true,
      data: {
        isUnread: true,
        activity: {
          entries: [{ text: "They can start" }, {}, {}, {}],
          tenders: [{ id: tender.id, closesOn: "2099-03-02" }],
          contracts: [{ id: contract.fileId, status: "PENDING" }],
        },
      },
    });
    expect(whole).toEqual({
      ok: true,
      data: {
        ...(refreshed.ok && z.object({}).loose().parse(refreshed.data)),
        news: "Council: They can start",
      },
    });
  });

  it("isn't found by another estate, whose people could otherwise read what it links", async () => {
    const estate = await seedEstate();
    const other = await seedEstate();
    const tender = await seedTender(estate);
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addTender", { id, tenderId: tender.id });

    expect(await readFields(other.admin.id, id, REFRESHED)).toEqual({ ok: true, data: null });
    expect(await readFields(other.admin.id, id, ["activity"])).toEqual({ ok: true, data: null });
  });
});

describe("another estate's tender or file", () => {
  it("can't be linked", async () => {
    const estate = await seedEstate();
    const other = await seedEstate();
    const tender = await seedTender(other);
    const contract = await seedContract(other, "Their contract");
    const { id } = await open(estate.council.id);

    expect(
      refusalCodeOf(await mutate(estate.council.id, "addTender", { id, tenderId: tender.id })),
    ).toBe(AppErrorCode.NOT_FOUND);
    expect(
      refusalCodeOf(await mutate(estate.council.id, "addFile", { id, fileId: contract.fileId })),
    ).toBe(AppErrorCode.NOT_FOUND);
    expect(
      refusalCodeOf(await mutate(other.council.id, "addTender", { id, tenderId: tender.id })),
    ).toBe(AppErrorCode.NOT_FOUND);
  });
});

const HOUR = 60 * 60 * 1000;

/** One whose bidding ended an hour ago, as its issue was opened: a deadline can't be moved once it's set. */
const seedEndedTender = async (estate: Estate) => {
  const tender = await seedTender(estate, new Date(Date.now() - HOUR));

  await db.transaction(async (tx) => {
    await recordEvent(tx, {
      kind: "tenders.opened",
      estateId: estate.estateId,
      actor: { userId: estate.admin.id },
      thingId: tender.id,
      data: { title: tender.title },
    });
  });

  return tender;
};

describe("a tender", () => {
  it("is an issue in progress for whoever opened it, with one post, which closes at the deadline", async () => {
    const estate = await seedEstate();
    const tender = await seedEndedTender(estate);

    await reportBid(estate.estateId, tender.id);

    const [{ id, ...issue }, ...others] = await findTeamIssues(estate.estateId);

    expect(others).toEqual([]);
    expect(issue).toMatchObject({
      title: "Get bids for Lobby painting",
      status: "DOING",
      ownerId: estate.admin.id,
    });

    await followContractsAndTenders();
    expect(await read(estate.council.id, id)).toMatchObject({
      status: "DONE",
      news: "Closed it because bidding for Lobby painting ended",
    });
    expect(
      await db.query.feedPosts.findMany({ where: eq(feedPosts.estateId, estate.estateId) }),
    ).toMatchObject([{ thingType: "issue", thingId: id }]);
  });

  it("stays open once reopened when two tenders on it had ended", async () => {
    const estate = await seedEstate();
    const tender = await seedEndedTender(estate);
    const [{ id }] = await findTeamIssues(estate.estateId);
    const other = await seedTender(estate, new Date(Date.now() - HOUR));

    await change(estate.council.id, "addTender", { id, tenderId: other.id });
    await db
      .update(issueTenders)
      .set({
        createdAt: new Date(Date.now() - 2 * HOUR),
      })
      .where(inArray(issueTenders.tenderId, [tender.id, other.id]));
    await followContractsAndTenders();
    expect((await read(estate.council.id, id)).status).toBe("DONE");

    await change(estate.council.id, "update", { id, status: "TODO" });
    await followContractsAndTenders();
    expect((await read(estate.council.id, id)).status).toBe("TODO");
  });

  it("closes each issue it's on, except one with something else under way", async () => {
    const estate = await seedEstate();
    const tender = await seedEndedTender(estate);
    const [first] = await findTeamIssues(estate.estateId);
    const { id: second } = await open(estate.council.id);

    await change(estate.council.id, "addTender", { id: second, tenderId: tender.id });
    await change(estate.council.id, "addTender", {
      id: first.id,
      tenderId: (await seedTender(estate)).id,
    });
    await db
      .update(issueTenders)
      .set({
        createdAt: new Date(Date.now() - 2 * HOUR),
      })
      .where(eq(issueTenders.tenderId, tender.id));
    await followContractsAndTenders();

    expect((await read(estate.council.id, first.id)).status).toBe("DOING");
    expect((await read(estate.council.id, second)).status).toBe("DONE");
  });

  it("stays open once someone reopens its issue", async () => {
    const estate = await seedEstate();

    await seedEndedTender(estate);
    await followContractsAndTenders();

    const [{ id }] = await findTeamIssues(estate.estateId);

    await change(estate.council.id, "update", { id, status: "DOING" });
    await followContractsAndTenders();

    expect((await read(estate.council.id, id)).status).toBe("DOING");
  });

  it("closes nothing when it had closed before it was linked", async () => {
    const estate = await seedEstate();
    const tender = await seedTender(estate, new Date(Date.now() - HOUR));
    const { id } = await open(estate.council.id);

    await change(estate.council.id, "addTender", { id, tenderId: tender.id });
    await followContractsAndTenders();

    expect((await read(estate.council.id, id)).status).toBe("TODO");
  });
});

describe("what's under way without an issue", () => {
  it("gets one, once", async () => {
    const estate = await seedEstate();

    await seedTender(estate);
    await seedContract(estate, "Painting contract");
    await followContractsAndTenders();
    await followContractsAndTenders();

    expect(await findTeamIssues(estate.estateId)).toMatchObject([
      { title: "Get bids for Lobby painting", status: "DOING" },
      { title: "Get Painting contract signed", status: "DOING" },
    ]);
  });
});
