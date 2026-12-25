import { setEmailSender } from "@graffiti/email/mailer";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { isTenderClosedError } from "../../../db/errors";
import { events, teams, tenderBids, tenderInvites, tenders } from "../../../db/schema/index";
import { seedNonAdmin, seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { GET as getOwnBid } from "../../../routes/api/bid/[token]/file";
import { POST as postBid } from "../../../routes/api/bid/[token]/index";
import { GET as getBid } from "../../../routes/api/tenders/bids/[id]";
import { callRouteAs } from "../../server/call-route-as";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { findBidPage, readBid, readOwnBid, submitBid } from "./bids.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();
const links = new Map<string, string>();
let failingEmail: string | null = null;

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
    },
  });

  setEmailSender(async ({ to: [{ email }], html }) => {
    if (email === failingEmail) {
      return { ok: false, error: { code: "DOWN", message: "No email today" } };
    }

    links.set(email, /\/bid\/([\w-]+)/.exec(html)?.[1] ?? "");

    return { ok: true };
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const FIRST = new TextEncoder().encode("%PDF-1.7 first price");
const SECOND = new TextEncoder().encode("%PDF-1.7 second price");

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

/** A tender one vendor is invited to, with the token from the email they got. */
const openTender = async () => {
  const { user: agent, team } = await seedNonAdmin();
  const email = `vendor-${crypto.randomUUID()}@example.com`;

  expect(await create(agent.id, [{ name: "Up Example", email }])).toMatchObject({ ok: true });

  const [tender] = await db.select().from(tenders).where(eq(tenders.teamId, team.id));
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
  it("opens for its vendor alone until the deadline, then for the estate", async () => {
    const { agent, team, tender, invite, token } = await openTender();
    const admin = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });

    await submitBid(token, { name: "price.pdf", bytes: FIRST });

    const { id: bidId } = await findBid(invite.id);

    expect(await readOwnBid(token)).toEqual({ fileName: "price.pdf", bytes: FIRST });

    for (const { id } of [agent, admin]) {
      expect(await readBid(id, bidId)).toBeNull();
      expect(await readTender(id, tender.id)).toMatchObject({
        data: { isClosed: false, bidCount: 1, vendors: [{ name: "Up Example", bid: null }] },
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

    await submitBid(token, { name: "price.pdf", bytes: FIRST });
    await closeTender(tender.id);

    expect(await readBid(stranger.id, (await findBid(invite.id)).id)).toBeNull();
    expect(await readTender(stranger.id, tender.id)).toMatchObject({ data: null });
  });

  it("is encrypted in storage, and its event doesn't say who sent it", async () => {
    const { team, invite, token } = await openTender();

    await submitBid(token, { name: "price.pdf", bytes: FIRST });
    await submitBid(token, { name: "price.pdf", bytes: SECOND });

    const { storageKey } = await findBid(invite.id);
    const reported = await db.select().from(events).where(eq(events.teamId, team.id));

    expect(new TextDecoder().decode(stored.get(storageKey))).not.toContain("price");
    expect(reported.filter(({ kind }) => kind === "tenders.bid")).toMatchObject([
      { actorId: null, actorName: null, actorEmail: null, data: { title: "Lift maintenance" } },
    ]);
  });
});

describe("submitBid", () => {
  it("replaces the vendor's earlier file before the deadline", async () => {
    const { invite, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST });

    const { storageKey: firstKey } = await findBid(invite.id);

    await submitBid(token, { name: "second.pdf", bytes: SECOND });

    expect(await readOwnBid(token)).toEqual({ fileName: "second.pdf", bytes: SECOND });
    expect(stored.has(firstKey)).toBe(false);
  });

  it("refuses a change after the deadline, and keeps the bid and its file", async () => {
    const { tender, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST });
    await closeTender(tender.id);

    const filesBefore = stored.size;

    await expect(submitBid(token, { name: "late.pdf", bytes: SECOND })).rejects.toMatchObject({
      code: AppErrorCode.FORBIDDEN,
    });
    expect(await readOwnBid(token)).toEqual({ fileName: "first.pdf", bytes: FIRST });
    expect(stored.size).toBe(filesBefore);
  });

  it("refuses a link nobody was sent", async () => {
    await expect(submitBid("wrong", { name: "a.pdf", bytes: FIRST })).rejects.toMatchObject({
      code: AppErrorCode.NOT_FOUND,
    });
  });
});

describe("the database", () => {
  it("refuses to change or delete a bid after the deadline, or to add one", async () => {
    const { tender, invite, token } = await openTender();
    const { tender: empty, invite: emptyInvite } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST });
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

    await submitBid(token, { name: "first.pdf", bytes: FIRST });
    await closeTender(tender.id);
    await db.delete(teams).where(eq(teams.id, team.id));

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
      .where(eq(tenders.teamId, team.id));

    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain(up);
  });

  it("is replaced by a new one, sent to the same address, that keeps the bid", async () => {
    const { agent, tender, invite, email, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST });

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

  it("shows the vendor their bid for 30 days after the deadline, then stops", async () => {
    const { tender, token } = await openTender();

    await submitBid(token, { name: "first.pdf", bytes: FIRST });
    await closeTender(tender.id, 29);

    expect(await readOwnBid(token)).not.toBeNull();

    await closeTender(tender.id, 30);

    expect(await readOwnBid(token)).toBeNull();
  });
});

describe("tender.create", () => {
  it("is for agents and admins, not the council", async () => {
    const { user: council } = await seedNonAdmin(TeamMemberRole.COUNCIL);
    const { user: admin } = await seedUser();
    const vendors = [{ name: "Up Example", email: "someone@example.com" }];

    expect(refusalCodeOf(await create(council.id, vendors))).toBe("UNAUTHORIZED");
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
  { origin = "http://localhost", ipAddress }: { origin?: string | null; ipAddress?: string } = {},
) => {
  const body = new FormData();

  if (file !== null) {
    body.append("file", file);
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
    // Just over the limit, and so far over that its length header is enough.
    for (const megabytes of [1.5, 3]) {
      const large = new Uint8Array(megabytes * 1024 * 1024);

      large.set(FIRST);
      expect((await send(token, pdf("large.pdf", large))).status).toBe(413);
    }

    expect((await send(token, null)).status).toBe(400);
    expect((await send(token, "just text")).status).toBe(400);
    expect(await findBid(invite.id)).toEqual(before);
    expect(stored.size).toBe(filesBefore);
  });

  it("refuse a bid sent from another site, or from no known one", async () => {
    const { invite, token } = await openTender();

    for (const origin of ["https://evil.example.net", null]) {
      expect((await send(token, pdf("planted.pdf"), { origin })).status).toBe(403);
    }

    expect(await findBid(invite.id)).toBeUndefined();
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
