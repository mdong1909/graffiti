import { setEmailSender } from "@graffiti/email/mailer";
import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";

import { db } from "../../../db/client";
import { isTenderClosedError } from "../../../db/errors";
import {
  categories,
  events,
  files,
  fileVersions,
  estates,
  tenderBids,
  tenderInvites,
  tenders,
} from "../../../db/schema/index";
import { seedNonAdmin, seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { GET as getCompany } from "../../../routes/api/bid/[token]/company";
import { POST as postDecline } from "../../../routes/api/bid/[token]/decline";
import { GET as getOwnBid } from "../../../routes/api/bid/[token]/file";
import { POST as postBid } from "../../../routes/api/bid/[token]/index";
import { GET as getFilePdf } from "../../../routes/api/files/pdf/[id]";
import { GET as getBid } from "../../../routes/api/tenders/bids/[id]";
import { callRouteAs } from "../../server/call-route-as";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { readUploadedPdf } from "../files/read-file.server";
import { trashFile } from "../files/trash.server";
import {
  declineToBid,
  findBidPage,
  findLastUen,
  readBid,
  readOwnBid,
  submitBid,
} from "./bids.server";
import { findTenders } from "./find-tenders.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();
const links = new Map<string, string>();
const receipts = new Map<string, string>();
let failingEmail: string | null = null;
let onFileDeleted = () => {};

beforeAll(async () => {
  testDb = await createTestDb();

  setConfigSource(() => ({ ENCRYPTION_KEY: "secret", VITE_DOCUMENT_SIZE_UPLOAD_LIMIT: 1 }));

  setStorageProvider({
    uploadFile: async ({ name, body }) => {
      const key = `${crypto.randomUUID()}/${name}`;
      stored.set(key, new Uint8Array(body));

      return { key };
    },
    getFile: async (key) => stored.get(key) ?? null,
    deleteFile: async (key) => {
      stored.delete(key);
      onFileDeleted();
    },
  });

  setEmailSender(async ({ to: [{ email }], subject, html }) => {
    if (email === failingEmail) {
      return { ok: false, error: { code: "DOWN", message: "No email today" } };
    }

    if (subject.includes("received your bid")) {
      receipts.set(email, html);
    } else {
      links.set(email, /\/bid\/([\w-]+)/.exec(html)?.[1] ?? "");
    }

    return { ok: true };
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const FIRST = new TextEncoder().encode("%PDF-1.7 first price");
const SECOND = new TextEncoder().encode("%PDF-1.7 second price");

const UEN = "201912345K";

const SELECT = ["id", "isClosed", "bidCount", "vendors"];

const create = async (userId: number, vendors: Array<{ name: string; email: string }>) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "tender.create",
    input: {
      title: "Lift maintenance",
      description: "",
      closesAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      vendors,
    },
    select: SELECT,
  });

const registerAnswer = () =>
  Response.json({
    success: true,
    result: { records: [{ entity_name: "UP EXAMPLE PTE. LTD.", uen_status_desc: "Registered" }] },
  });

/**
 * Makes ACRA's register answer only once a bid has replaced another, which deletes the earlier file. The database has
 * one connection here, so asking it whether the bid is in would break into the transaction saving it.
 */
const answerOnceReplaced = (beforeAnswer = async () => {}) => {
  const replaced = new Promise<void>((resolve) => {
    onFileDeleted = resolve;
  });

  vi.stubGlobal("fetch", async () => {
    await replaced;
    await beforeAnswer();

    return registerAnswer();
  });
};

/** A tender one vendor is invited to, with the token from the email they got. */
const openTender = async () => {
  const { user: agent, team } = await seedNonAdmin();
  const email = `vendor-${crypto.randomUUID()}@example.com`;

  expect(await create(agent.id, [{ name: "Up Example", email }])).toMatchObject({ ok: true });

  const [tender] = await db.select().from(tenders).where(eq(tenders.estateId, team.id));
  const [invite] = await db
    .select()
    .from(tenderInvites)
    .where(eq(tenderInvites.tenderId, tender.id));

  return { agent, team, tender, invite, email, token: links.get(email) ?? "" };
};

/** Moves a deadline into the past, which takes switching off the trigger that stops anyone doing so. */
const closeTender = async (id: string, daysAgo = 0) => {
  await db.execute(sql`ALTER TABLE "Tender" DISABLE TRIGGER "Tender_refuse_change"`);
  await db
    .update(tenders)
    .set({ closesAt: new Date(Date.now() - 1000 - daysAgo * 24 * 60 * 60 * 1000) })
    .where(eq(tenders.id, id));
  await db.execute(sql`ALTER TABLE "Tender" ENABLE TRIGGER "Tender_refuse_change"`);
};

const readTender = async (userId: number, id: string) =>
  await callFateAs(userId, { kind: "query", name: "tender", args: { id }, select: SELECT });

const findBid = async (inviteId: string) => {
  const [bid] = await db.select().from(tenderBids).where(eq(tenderBids.inviteId, inviteId));

  return bid;
};

describe("a sealed bid", () => {
  it("uses only public scope for search, keeping bid details and other estates out of tag decisions", async () => {
    const { agent, team, tender, token } = await openTender();
    const other = await seedUser();
    const lift = (await db.select().from(categories).where(eq(categories.estateId, team.id))).find(
      (t) => t.name === "Lifts",
    );
    if (!lift) {
      throw new Error("Missing seeded tag");
    }
    const [secret, foreign] = await db
      .insert(categories)
      .values([
        { estateId: team.id, name: "Privatequote", description: "" },
        { estateId: other.team.id, name: "Other", description: "" },
      ])
      .returning();
    await submitBid(token, { name: "Privatequote.pdf", bytes: FIRST, uen: UEN });
    const search = async (query: string) =>
      await callFateAs(agent.id, {
        kind: "query",
        name: "estateSearch",
        args: { query },
        select: ["hits", "tags"],
      });
    expect(await search("Privatequote")).toMatchObject({ data: { hits: [], tags: [] } });
    expect(await search("#Elevator")).toMatchObject({
      data: { hits: [{ href: "/tenders?tender=" + tender.id }], tags: [{ id: lift.id, count: 1 }] },
    });
    const decide = async (userId: number, categoryId: string) =>
      await callFateAs(userId, {
        kind: "mutation",
        name: "recordTags.change",
        input: { kind: "Tenders", recordId: tender.id, categoryId, applied: false },
        select: ["choices"],
      });
    expect(refusalCodeOf(await decide(agent.id, foreign.id))).toBe(AppErrorCode.NOT_FOUND);
    expect(refusalCodeOf(await decide(other.user.id, foreign.id))).toBe(AppErrorCode.NOT_FOUND);
    expect(await decide(agent.id, lift.id)).toMatchObject({
      data: {
        choices: expect.arrayContaining([
          expect.objectContaining({ id: lift.id, decision: false }),
          expect.objectContaining({ id: secret.id, source: null }),
        ]),
      },
    });
    expect(await search("#Elevator")).toMatchObject({ data: { hits: [], tags: [] } });
  });

  it("opens for its vendor alone until the deadline, then for the estate", async () => {
    const { agent, team, tender, invite, token } = await openTender();
    const admin = await seedTeamMember({ estateId: team.id, isAdmin: true });

    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });

    const { id: bidId } = await findBid(invite.id);

    expect(await readOwnBid(token)).toEqual({ fileName: "price.pdf", bytes: FIRST });

    for (const { id } of [agent, admin]) {
      expect(await readBid(id, bidId)).toBeNull();
      expect(await readTender(id, tender.id)).toMatchObject({
        data: {
          isClosed: false,
          bidCount: 1,
          vendors: [{ name: "Up Example", hasBid: true, bid: null }],
        },
      });
    }

    await closeTender(tender.id);

    expect(await readBid(agent.id, bidId)).toEqual({ fileName: "price.pdf", bytes: FIRST });
    expect(await readTender(agent.id, tender.id)).toMatchObject({
      data: { isClosed: true, vendors: [{ bid: { id: bidId, fileName: "price.pdf" } }] },
    });
  });

  it("stays closed to another estate after the deadline", async () => {
    const { tender, invite, token } = await openTender();
    const { user: stranger } = await seedUser();

    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });
    await closeTender(tender.id);

    expect(await readBid(stranger.id, (await findBid(invite.id)).id)).toBeNull();
    expect(await readTender(stranger.id, tender.id)).toMatchObject({ data: null });
  });

  it("is encrypted in storage, and its event doesn't say who sent it", async () => {
    const { team, invite, token } = await openTender();

    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });
    await submitBid(token, { name: "price.pdf", bytes: SECOND, uen: UEN });

    const { storageKey } = await findBid(invite.id);
    const reported = await db.select().from(events).where(eq(events.estateId, team.id));

    expect(new TextDecoder().decode(stored.get(storageKey))).not.toContain("price");
    expect(reported.filter(({ kind }) => kind === "tenders.bid")).toMatchObject([
      { actorId: null, actorName: null, actorEmail: null, data: { title: "Lift maintenance" } },
    ]);
  });
});

const findBidFile = async (inviteId: string) => {
  const { id: bidId } = await findBid(inviteId);
  const [file] = await db
    .select({ id: files.id, versionId: fileVersions.id })
    .from(files)
    .innerJoin(fileVersions, eq(fileVersions.fileId, files.id))
    .where(eq(files.bidId, bidId));

  return file;
};

const readBidFile = async (userId: number, id: string) =>
  await callFateAs(userId, {
    kind: "query",
    name: "file",
    args: { id },
    select: ["name", "vendor", "addedBy", "addedOn", "canDelete", "tenderId", "lockedUntil"],
  });

const openFilePdf = async (userId: number, versionId: string) =>
  await callRouteAs(
    userId,
    { pattern: "/api/files/pdf/:id", route: getFilePdf },
    `/api/files/pdf/${versionId}`,
  );

describe("a bid in Files", () => {
  it("keeps the day it opens", async () => {
    const { agent, invite, token } = await openTender();

    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });

    const { id } = await findBidFile(invite.id);
    const before = await readBidFile(agent.id, id);

    expect(
      await callFateAs(agent.id, {
        kind: "mutation",
        name: "file.update",
        input: { id, addedOn: "2026-01-27" },
        select: ["id"],
      }),
    ).toMatchObject({ ok: false });
    expect(await readBidFile(agent.id, id)).toEqual(before);
  });

  it("opens all parts of a streamed bid after closing", async () => {
    const { agent, tender, invite, token } = await openTender();
    vi.stubGlobal("fetch", async () => registerAnswer());
    const body = new Blob([FIRST, new Uint8Array(6_000_000), SECOND]);
    await submitBid(token, { name: "parts.pdf", stream: body.stream(), size: body.size, uen: UEN });
    const { versionId } = await findBidFile(invite.id);
    expect((await openFilePdf(agent.id, versionId)).status).toBe(404);
    await closeTender(tender.id);
    const opened = await openFilePdf(agent.id, versionId);
    expect(hashBytes(new Uint8Array(await opened.arrayBuffer()))).toBe(
      hashBytes(new Uint8Array(await body.arrayBuffer())),
    );
  });

  it("is listed but locked until the deadline, for an admin too, then opens", async () => {
    const { agent, team, tender, invite, token } = await openTender();
    const admin = await seedTeamMember({ estateId: team.id, isAdmin: true });

    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });

    const { id, versionId } = await findBidFile(invite.id);

    for (const user of [agent, admin]) {
      const file = await readBidFile(user.id, id);

      expect(file).toMatchObject({
        data: {
          name: "Up Example - Lift maintenance",
          vendor: "Up Example",
          addedBy: "Up Example",
          canDelete: false,
          tenderId: tender.id,
          lockedUntil: tender.closesAt.toISOString(),
        },
      });
      expect(JSON.stringify(file)).not.toContain("price");
      expect((await openFilePdf(user.id, versionId)).status).toBe(404);
    }

    await closeTender(tender.id);

    expect(await readBidFile(agent.id, id)).toMatchObject({ data: { lockedUntil: null } });

    const opened = await openFilePdf(agent.id, versionId);

    expect(opened.status).toBe(200);
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(FIRST);
  });

  it("stays one file with the same version when the bid is replaced, and opens the last one", async () => {
    const { agent, tender, invite, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });

    const before = await findBidFile(invite.id);

    await submitBid(token, { name: "second.pdf", bytes: SECOND, uen: UEN });

    expect(await findBidFile(invite.id)).toEqual(before);

    await closeTender(tender.id);

    const opened = await openFilePdf(agent.id, before.versionId);

    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(SECOND);
  });

  it("stays closed to another estate after the deadline", async () => {
    const { tender, invite, token } = await openTender();
    const { user: stranger } = await seedUser();

    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });
    await closeTender(tender.id);

    expect((await openFilePdf(stranger.id, (await findBidFile(invite.id)).versionId)).status).toBe(
      404,
    );
  });

  it("can't be deleted or sent for signatures, before or after the deadline", async () => {
    const { agent, team, tender, invite, token } = await openTender();

    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });

    const { id } = await findBidFile(invite.id);

    await expect(trashFile(agent.id, id)).rejects.toMatchObject({ statusCode: 409 });
    expect(await readUploadedPdf(team.id, id)).toBeNull();

    await closeTender(tender.id);

    await expect(trashFile(agent.id, id)).rejects.toMatchObject({ statusCode: 409 });
    expect(await readUploadedPdf(team.id, id)).toBeNull();
  });
});

describe("submitBid", () => {
  it("replaces the vendor's earlier file before the deadline", async () => {
    const { invite, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });

    const { storageKey: firstKey } = await findBid(invite.id);

    await submitBid(token, { name: "second.pdf", bytes: SECOND, uen: UEN });

    expect(await readOwnBid(token)).toEqual({ fileName: "second.pdf", bytes: SECOND });
    expect(stored.has(firstKey)).toBe(false);
  });

  it("refuses a change after the deadline, and keeps the bid and its file", async () => {
    const { tender, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });
    await closeTender(tender.id);

    const filesBefore = stored.size;

    await expect(
      submitBid(token, { name: "late.pdf", bytes: SECOND, uen: UEN }),
    ).rejects.toMatchObject({
      code: AppErrorCode.FORBIDDEN,
    });
    expect(await readOwnBid(token)).toEqual({ fileName: "first.pdf", bytes: FIRST });
    expect(stored.size).toBe(filesBefore);
  });

  it("emails the vendor the file's name, time and fingerprint, and no link to the bid", async () => {
    const { invite, email, token } = await openTender();

    expect(await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN })).toEqual({
      isReceiptSent: true,
    });

    const { submittedAt } = await findBid(invite.id);
    const receipt = receipts.get(email) ?? "";

    expect(receipt).toContain("first.pdf");
    expect(receipt).toContain(submittedAt.toISOString().slice(0, 19).replace("T", " "));
    expect(receipt).toContain("7931d54bdae311c1ea7b6a7d7092710da1c2219d52385ed2e82290089a06fa71");
    expect(receipt).not.toContain(token);

    await submitBid(token, { name: "second.pdf", bytes: SECOND, uen: UEN });

    expect(receipts.get(email)).toContain(
      "e1b3af9ba111d0d38cb09767c465b12459d753a29040b024473c95d66575d1df",
    );
    expect(receipts.get(email)).toContain("took the place of");
  });

  it("takes a bid while ACRA's register is down, and marks its UEN as not checked", async () => {
    const { invite, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });

    expect(await findBid(invite.id)).toMatchObject({ uen: UEN, acraName: null, acraStatus: null });
  });

  it("saves the bid before ACRA's register answers, then adds its answer", async () => {
    const { invite, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });
    answerOnceReplaced();
    await submitBid(token, { name: "second.pdf", bytes: SECOND, uen: UEN });

    expect(await findBid(invite.id)).toMatchObject({
      acraName: "UP EXAMPLE PTE. LTD.",
      acraStatus: "registered",
    });
  });

  it("keeps a bid when the tender closes before ACRA's register answers, as not checked", async () => {
    const { tender, invite, email, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });
    answerOnceReplaced(async () => await closeTender(tender.id));

    expect(await submitBid(token, { name: "second.pdf", bytes: SECOND, uen: UEN })).toEqual({
      isReceiptSent: true,
    });
    expect(await readOwnBid(token)).toEqual({ fileName: "second.pdf", bytes: SECOND });
    expect((await findBidPage(token))?.isClosed).toBe(true);
    expect(await findBid(invite.id)).toMatchObject({ uen: UEN, acraName: null, acraStatus: null });
    expect(receipts.get(email)).toContain("not checked with ACRA");
  });

  it("keeps a bid whose receipt can't be emailed, and says so", async () => {
    const { email, token } = await openTender();

    failingEmail = email;

    expect(await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN })).toEqual({
      isReceiptSent: false,
    });
    expect(await readOwnBid(token)).toEqual({ fileName: "first.pdf", bytes: FIRST });
  });

  it("refuses a link nobody was sent", async () => {
    await expect(
      submitBid("wrong", { name: "a.pdf", bytes: FIRST, uen: UEN }),
    ).rejects.toMatchObject({
      code: AppErrorCode.NOT_FOUND,
    });
  });
});

describe("a tender's activity", () => {
  it("says what happened in order, with who declined but not whose bid came in", async () => {
    const { agent, tender, invite, token } = await openTender();
    const ask = async (name: string, input: object) =>
      await callFateAs(agent.id, {
        kind: "mutation",
        name,
        input: { id: tender.id, ...input },
        select: SELECT,
      });

    await declineToBid(token);
    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });
    await ask("tender.inviteVendors", {
      vendors: [{ name: "Leafy Example", email: "leafy-activity@example.com" }],
    });
    await ask("tender.resendInvite", { inviteId: invite.id });

    const [record] = await findTenders(tender.estateId, [tender.id]);

    expect(record.activity.map(({ text }) => text)).toEqual([
      `${agent.name} opened a tender`,
      "Up Example declined to bid",
      "A sealed bid came in",
      `${agent.name} invited Leafy Example to bid`,
      `${agent.name} resent Up Example their invite`,
    ]);
  });
});

describe("findLastUen", () => {
  it("is what the vendor last gave the same estate, and never another", async () => {
    const { team, email, token } = await openTender();
    const other = await openTender();

    expect(await findLastUen(team.id, email)).toBeNull();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });

    expect(await findLastUen(team.id, email)).toBe(UEN);
    expect(await findLastUen(other.team.id, email)).toBeNull();
    expect(await findLastUen(team.id, other.email)).toBeNull();
  });
});

describe("declineToBid", () => {
  it("tells the estate who declined, and reports it once", async () => {
    const { agent, team, tender, token } = await openTender();

    await declineToBid(token);
    await declineToBid(token);

    expect(await readTender(agent.id, tender.id)).toMatchObject({
      data: { bidCount: 0, vendors: [{ name: "Up Example", hasDeclined: true, hasBid: false }] },
    });

    const reported = await db.select().from(events).where(eq(events.estateId, team.id));

    expect(reported.filter(({ kind }) => kind === "tenders.declined")).toMatchObject([
      { actorId: null, data: { title: "Lift maintenance", vendor: "Up Example" } },
    ]);
  });

  it("is taken back by a bid sent afterwards", async () => {
    const { agent, tender, token } = await openTender();

    await declineToBid(token);
    await submitBid(token, { name: "price.pdf", bytes: FIRST, uen: UEN });

    expect(await readTender(agent.id, tender.id)).toMatchObject({
      data: { bidCount: 1, vendors: [{ hasDeclined: false, hasBid: true }] },
    });
  });

  it("refuses a vendor who has bid, one whose tender has closed, and a link nobody was sent", async () => {
    const { token: bidder } = await openTender();
    const { tender, token: late } = await openTender();

    await submitBid(bidder, { name: "price.pdf", bytes: FIRST, uen: UEN });
    await closeTender(tender.id);

    await expect(declineToBid(bidder)).rejects.toMatchObject({ code: AppErrorCode.FORBIDDEN });
    await expect(declineToBid(late)).rejects.toMatchObject({ code: AppErrorCode.FORBIDDEN });
    await expect(declineToBid("wrong")).rejects.toMatchObject({ code: AppErrorCode.NOT_FOUND });
  });
});

describe("the database", () => {
  it("refuses to change or delete a bid after the deadline, or to add one", async () => {
    const { tender, invite, token } = await openTender();
    const { tender: empty, invite: emptyInvite } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });
    await closeTender(tender.id);
    await closeTender(empty.id);

    const change = db
      .update(tenderBids)
      .set({ storageKey: "another" })
      .where(eq(tenderBids.inviteId, invite.id));
    const add = db.insert(tenderBids).values({
      inviteId: emptyInvite.id,
      storageKey: "late",
      fileName: "late.pdf",
      size: 1,
      submittedAt: new Date(0),
    });

    await expect(change).rejects.toSatisfy(isTenderClosedError);
    await expect(add).rejects.toSatisfy(isTenderClosedError);
    await expect(db.delete(tenderBids).where(eq(tenderBids.inviteId, invite.id))).rejects.toThrow();
  });

  it("refuses to move a deadline, or to point an invite at another email", async () => {
    const { tender, invite } = await openTender();

    await expect(
      db.update(tenders).set({ closesAt: new Date() }).where(eq(tenders.id, tender.id)),
    ).rejects.toThrow();
    await expect(db.delete(tenders).where(eq(tenders.id, tender.id))).rejects.toThrow();
    await expect(
      db
        .update(tenderInvites)
        .set({ email: "agent@example.com" })
        .where(eq(tenderInvites.id, invite.id)),
    ).rejects.toThrow();
    await expect(db.delete(tenderInvites).where(eq(tenderInvites.id, invite.id))).rejects.toThrow();
  });

  it("still lets a whole team go, with its closed tenders", async () => {
    const { team, tender, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });
    await closeTender(tender.id);
    await db.delete(estates).where(eq(estates.id, team.id));

    expect(await db.$count(tenders, eq(tenders.id, tender.id))).toBe(0);
  });
});

describe("a vendor's link", () => {
  it("is their own, is stored only as a hash, and never reaches the estate", async () => {
    const { user: agent, team } = await seedNonAdmin();
    const created = await create(agent.id, [
      { name: "Up Example", email: "up@example.com" },
      { name: "Leafy Example", email: "Leafy@Example.com" },
    ]);
    const up = links.get("up@example.com") ?? "";
    const leafy = links.get("leafy@example.com") ?? "";

    expect((await findBidPage(up))?.vendorName).toBe("Up Example");
    expect((await findBidPage(leafy))?.vendorName).toBe("Leafy Example");
    expect(JSON.stringify(created)).not.toContain(up);

    const rows = await db
      .select()
      .from(tenderInvites)
      .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
      .where(eq(tenders.estateId, team.id));

    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain(up);
  });

  it("is replaced by a new one, sent to the same address, that keeps the bid", async () => {
    const { agent, tender, invite, email, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });

    const resent = await callFateAs(agent.id, {
      kind: "mutation",
      name: "tender.resendInvite",
      input: { id: tender.id, inviteId: invite.id },
      select: SELECT,
    });
    const newToken = links.get(email) ?? "";

    expect(JSON.stringify(resent)).not.toContain(newToken);
    expect(await findBidPage(token)).toBeNull();
    expect(await readOwnBid(newToken)).toEqual({ fileName: "first.pdf", bytes: FIRST });
  });

  it("shows the vendor their bid for 14 days after the deadline, then stops", async () => {
    const { tender, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST, uen: UEN });
    await closeTender(tender.id, 13);

    expect(await readOwnBid(token)).not.toBeNull();

    await closeTender(tender.id, 14);

    expect(await readOwnBid(token)).toBeNull();
  });
});

describe("tender.create", () => {
  it("allows council members and admins", async () => {
    const { user: council } = await seedNonAdmin(EstateMemberRole.COUNCIL);
    const { user: admin } = await seedUser();
    const vendors = [{ name: "Up Example", email: "someone@example.com" }];

    expect(await create(council.id, vendors)).toMatchObject({ ok: true });
    expect(await create(admin.id, vendors)).toMatchObject({ ok: true });
  });

  it("marks an invite whose email failed, and still sends the others", async () => {
    const { user: agent } = await seedNonAdmin();

    failingEmail = "down@example.com";

    expect(
      await create(agent.id, [
        { name: "A", email: "down@example.com" },
        { name: "B", email: "fine@example.com" },
      ]),
    ).toMatchObject({
      data: {
        vendors: [
          { name: "A", isInviteSent: false },
          { name: "B", isInviteSent: true },
        ],
      },
    });
  });
});

const invite = async (userId: number, id: string, email: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "tender.inviteVendors",
    input: { id, vendors: [{ name: "Late Example", email }] },
    select: SELECT,
  });

describe("tender.inviteVendors", () => {
  it("refuses a vendor who is already invited, and anyone once the tender has closed", async () => {
    const { agent, tender, email } = await openTender();

    expect(refusalCodeOf(await invite(agent.id, tender.id, email.toUpperCase()))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
    expect(await invite(agent.id, tender.id, "new@example.com")).toMatchObject({ ok: true });

    await closeTender(tender.id);

    expect(refusalCodeOf(await invite(agent.id, tender.id, "later@example.com"))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
  });
});

const pdf = (name: string, bytes = FIRST) => new File([bytes], name, { type: "application/pdf" });

const send = async (
  token: string,
  file: File | string | null,
  {
    origin = "http://localhost",
    ipAddress,
    uen = UEN,
  }: { origin?: string | null; ipAddress?: string; uen?: string | null } = {},
) => {
  const body = new FormData();

  if (file !== null) {
    body.append("file", file);
  }

  if (uen !== null) {
    body.append("uen", uen);
  }

  return await callRouteAs(
    null,
    { pattern: "/api/bid/:token", route: postBid },
    `/api/bid/${token}`,
    { method: "POST", body, ipAddress, headers: origin === null ? {} : { origin } },
  );
};

const openOwn = async (token: string) =>
  await callRouteAs(
    null,
    { pattern: "/api/bid/:token/file", route: getOwnBid },
    `/api/bid/${token}/file`,
  );

const lookUp = async (token: string, uen: string) =>
  await callRouteAs(
    null,
    { pattern: "/api/bid/:token/company", route: getCompany },
    `/api/bid/${token}/company?uen=${uen}`,
  );

const openAs = async (userId: number | null, bidId: string) =>
  await callRouteAs(
    userId,
    { pattern: "/api/tenders/bids/:id", route: getBid },
    `/api/tenders/bids/${bidId}`,
  );

describe("the bid routes", () => {
  it("take one PDF within the size limit, and a refused upload leaves the bid as it was", async () => {
    const { invite, token } = await openTender();

    expect((await send(token, pdf("price.pdf"))).status).toBe(200);

    const before = await findBid(invite.id);
    const filesBefore = stored.size;

    // Named and typed as a PDF, so only its bytes give it away.
    expect((await send(token, pdf("page.pdf", new TextEncoder().encode("<html>")))).status).toBe(
      415,
    );
    const tooLarge = await callRouteAs(
      null,
      { pattern: "/api/bid/:token", route: postBid },
      `/api/bid/${token}`,
      {
        method: "POST",
        body: FIRST,
        headers: {
          origin: "http://localhost",
          "content-length": "70000001",
          "X-Bid-Name": "bid.pdf",
          "X-Bid-Uen": UEN,
        },
      },
    );
    expect(tooLarge.status).toBe(413);

    expect((await send(token, null)).status).toBe(400);
    expect((await send(token, "just text")).status).toBe(400);
    expect(await findBid(invite.id)).toEqual(before);
    expect(stored.size).toBe(filesBefore);
  });

  it("discards a truncated upload without changing the sealed bid", async () => {
    const { token, invite } = await openTender();
    await submitBid(token, { name: "original.pdf", uen: UEN, bytes: FIRST });
    const before = await findBid(invite.id);
    const keys = [...stored.keys()];
    const body = new Uint8Array(5_000_000);
    body.set(FIRST);
    await expect(
      submitBid(token, {
        name: "replacement.pdf",
        uen: UEN,
        stream: new Blob([body]).stream(),
        size: 5_000_001,
      }),
    ).rejects.toMatchObject({ code: AppErrorCode.INVALID_BODY });
    expect([...stored.keys()]).toEqual(keys);
    expect(await findBid(invite.id)).toEqual(before);
  });

  it("need a UEN, and tell the estate it and its name at ACRA once the tender closes", async () => {
    const { agent, tender, invite: invited, email, token } = await openTender();

    vi.stubGlobal("fetch", async () => registerAnswer());

    expect((await send(token, pdf("a.pdf"), { uen: "2019" })).status).toBe(400);
    expect((await send(token, pdf("a.pdf"), { uen: null })).status).toBe(400);
    expect(await findBid(invited.id)).toBeUndefined();

    expect((await send(token, pdf("a.pdf"), { uen: " 201912345k " })).status).toBe(200);
    expect(await findBid(invited.id)).toMatchObject({
      uen: "201912345K",
      acraName: "UP EXAMPLE PTE. LTD.",
      acraStatus: "registered",
    });
    expect(receipts.get(email)).toContain("UP EXAMPLE PTE. LTD. (UEN 201912345K)");
    expect(JSON.stringify(await readTender(agent.id, tender.id))).not.toContain("201912345K");

    await closeTender(tender.id);

    expect(await readTender(agent.id, tender.id)).toMatchObject({
      data: { vendors: [{ bid: { uen: "201912345K", acraName: "UP EXAMPLE PTE. LTD." } }] },
    });
  });

  it("refuse a bid sent from another site, or from no known one", async () => {
    const { invite, token } = await openTender();

    for (const origin of ["https://evil.example.net", null]) {
      expect((await send(token, pdf("planted.pdf"), { origin })).status).toBe(403);
    }

    expect(await findBid(invite.id)).toBeUndefined();
  });

  it("decline for a vendor, but not from another site", async () => {
    const { invite, token } = await openTender();
    const decline = async (origin: string) =>
      await callRouteAs(
        null,
        { pattern: "/api/bid/:token/decline", route: postDecline },
        `/api/bid/${token}/decline`,
        { method: "POST", headers: { origin } },
      );
    const findDecline = async () =>
      (await db.select().from(tenderInvites).where(eq(tenderInvites.id, invite.id)))[0].declinedAt;

    expect((await decline("https://evil.example.net")).status).toBe(403);
    expect(await findDecline()).toBeNull();
    expect((await decline("http://localhost")).status).toBe(200);
    expect(await findDecline()).not.toBeNull();
  });

  it("limit how often one address can send", async () => {
    const ipAddress = "198.51.100.20";

    for (let sent = 0; sent < 20; sent += 1) {
      expect((await send("unknown", pdf("a.pdf"), { ipAddress })).status).toBe(404);
    }

    const limited = await send("unknown", pdf("a.pdf"), { ipAddress });

    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).not.toBeNull();
    expect((await send("unknown", pdf("a.pdf"))).status).toBe(404);
  });

  it("look up a UEN only for someone with a link to a tender that's open", async () => {
    const { tender, token } = await openTender();
    const register = vi.fn(async () => Response.json({ success: true, result: { records: [] } }));

    vi.stubGlobal("fetch", register);

    expect((await lookUp("wrong", UEN)).status).toBe(404);
    expect((await lookUp(token, "2019")).status).toBe(400);
    expect(register).not.toHaveBeenCalled();
    expect(await (await lookUp(token, UEN)).json()).toEqual({
      entry: { acraStatus: "not-found", acraName: null },
    });

    await closeTender(tender.id);

    expect((await lookUp(token, UEN)).status).toBe(404);
  });

  it("give a vendor their own bid, uncached, and nothing for a link nobody was sent", async () => {
    const { token } = await openTender();

    expect((await openOwn(token)).status).toBe(404);
    await send(token, pdf("price.pdf"));

    const own = await openOwn(token);

    expect(new Uint8Array(await own.arrayBuffer())).toEqual(FIRST);
    expect(own.headers.get("cache-control")).toContain("no-store");
    expect((await openOwn("unknown")).status).toBe(404);
  });

  it("open a bid for its own estate once the tender closes, and take no more", async () => {
    const { agent, tender, invite, token } = await openTender();
    const { user: stranger } = await seedUser();

    await send(token, pdf("price.pdf"));

    const { id: bidId } = await findBid(invite.id);

    expect((await openAs(agent.id, bidId)).status).toBe(404);

    await closeTender(tender.id);

    const opened = await openAs(agent.id, bidId);

    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(FIRST);
    expect(opened.headers.get("cache-control")).toContain("no-store");
    expect((await openAs(stranger.id, bidId)).status).toBe(404);
    expect((await openAs(null, bidId)).status).toBe(401);
    expect((await send(token, pdf("late.pdf"))).status).toBe(403);
  });
});
