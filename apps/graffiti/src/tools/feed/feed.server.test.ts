import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { envelopeItems, events, teams } from "../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../db/seed/documents";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { recordEvent } from "../../server/events/record-event";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { completeDocumentWithToken } from "../esignature/signing/complete-document-with-token.server";
import { rejectDocumentWithToken } from "../esignature/signing/reject-document-with-token.server";
import { addUploadedPdf } from "../files/add-file.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
  setStorageProvider({
    uploadFile: async ({ name }) => ({ key: `${crypto.randomUUID()}/${name}` }),
    getFile: async () => null,
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedEstate = async () => {
  const { user: owner, team } = await seedUser({ name: "Namey McFakerson" });
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  return { owner, council, team };
};

const uploadFile = async (userId: number, name: string) =>
  await addUploadedPdf(userId, {
    name: `${name}.pdf`,
    bytes: new Uint8Array([1]),
    preview: null,
    sample: null,
  });

const SELECT = [
  "events.id",
  "events.tool",
  "events.kind",
  "events.actorName",
  "events.title",
  "events.sentence",
  "events.detail",
  "events.href",
];

const ZFeed = z.object({
  events: z.object({
    items: z.array(
      z.object({
        cursor: z.string(),
        node: z.object({
          tool: z.string(),
          kind: z.string(),
          actorName: z.string().nullable(),
          title: z.string(),
          sentence: z.string(),
          detail: z.string().nullable(),
          href: z.string().nullable(),
        }),
      }),
    ),
    pagination: z.object({
      hasNext: z.boolean(),
    }),
  }),
});

const readFeed = async (userId: number, page: { first?: number; after?: string } = {}) => {
  const result = await callFateAs(userId, {
    kind: "query",
    name: "feed",
    select: SELECT,
    selectionArgs: { events: page },
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  const { items, pagination } = ZFeed.parse(result.data).events;

  return {
    events: items.map(({ node }) => node),
    hasNext: pagination.hasNext,
    lastCursor: items.at(-1)?.cursor,
  };
};

const titlesOf = (feed: Awaited<ReturnType<typeof readFeed>>) =>
  feed.events.map(({ title }) => title);

const change = async (userId: number, name: string, id: string) => {
  const result = await callFateAs(userId, {
    kind: "mutation",
    name,
    input: { id },
    select: ["id"],
  });

  expect(refusalCodeOf(result)).toBeNull();
};

const sendContract = async ({ owner, team }: Awaited<ReturnType<typeof seedEstate>>) => {
  const { document, recipients } = await seedPendingDocumentWithFullFields({
    owner,
    teamId: team.id,
    recipients: ["casey@vendor.test"],
    fields: [],
  });

  const item = await db.query.envelopeItems.findFirst({
    where: eq(envelopeItems.envelopeId, document.id),
  });

  return {
    id: { type: "envelopeId", id: document.id } as const,
    title: document.title,
    fileId: item?.fileId,
    signer: recipients[0],
  };
};

describe("the feed", () => {
  it("says who uploaded, trashed and restored a file, the latest first, and links only what can be opened", async () => {
    const { owner, council } = await seedEstate();
    const { id } = await uploadFile(owner.id, "Lift contract");

    await change(owner.id, "file.trash", id);

    const inTrash = await readFeed(council.id);

    expect(inTrash.events.map(({ href }) => href)).toEqual([null, null]);

    await change(owner.id, "file.restore", id);

    const { events: shown } = await readFeed(council.id);

    expect(shown.map(({ sentence }) => sentence)).toEqual([
      "{actor} restored {target} from the trash",
      "{actor} moved {target} to the trash",
      "{actor} uploaded {target}",
    ]);
    expect(shown[2]).toEqual({
      tool: "files",
      kind: "files.uploaded",
      actorName: "Namey McFakerson",
      title: "Lift contract",
      sentence: "{actor} uploaded {target}",
      detail: null,
      href: `/files?file=${id}`,
    });
  });

  it("names a signer from outside, who has no account", async () => {
    const estate = await seedEstate();
    const { id, title, fileId, signer } = await sendContract(estate);

    await completeDocumentWithToken({
      token: signer.token,
      id,
      agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    });

    const { events: shown } = await readFeed(estate.owner.id);

    expect(shown[0]).toEqual({
      tool: "esignature",
      kind: "esignature.signed",
      actorName: signer.name || signer.email,
      title,
      sentence: "{actor} signed {target}",
      detail: null,
      href: `/files?file=${fileId}`,
    });
  });

  it("says who cancelled a contract", async () => {
    const estate = await seedEstate();
    const { id, title } = await sendContract(estate);

    await callFateAs(estate.owner.id, {
      kind: "mutation",
      name: "envelope.cancel",
      input: { teamId: estate.team.id, envelopeId: id.id },
      select: ["id"],
    });

    const { events: shown } = await readFeed(estate.owner.id);

    expect(shown[0]).toMatchObject({
      kind: "esignature.cancelled",
      actorName: "Namey McFakerson",
      title,
      sentence: "{actor} cancelled {target}",
    });
  });

  it("keeps what a signer typed out of the sentence, so it can't name someone else", async () => {
    const estate = await seedEstate();
    const { id, signer } = await sendContract(estate);

    await rejectDocumentWithToken({
      token: signer.token,
      id,
      reason: "Ask {actor} about {target}",
    });

    const { events: shown } = await readFeed(estate.owner.id);

    expect(shown[0]).toMatchObject({
      sentence: "{actor} refused to sign {target}",
      detail: "Ask {actor} about {target}",
    });
  });

  it("carries on after the last event shown, though newer ones came in since, until there are no more", async () => {
    const { owner } = await seedEstate();

    await uploadFile(owner.id, "First");
    await uploadFile(owner.id, "Second");
    await uploadFile(owner.id, "Third");

    const latest = await readFeed(owner.id, { first: 2 });

    expect(titlesOf(latest)).toEqual(["Third", "Second"]);
    expect(latest.hasNext).toBe(true);

    await uploadFile(owner.id, "Fourth");

    const earlier = await readFeed(owner.id, { first: 2, after: latest.lastCursor });

    expect(titlesOf(earlier)).toEqual(["First"]);
    expect(earlier.hasNext).toBe(false);
  });

  it("goes on past events it can't read", async () => {
    const { owner, team } = await seedEstate();

    await uploadFile(owner.id, "First");
    await db.insert(events).values(
      ["file_1", "file_2", "file_3"].map((thingId) => ({
        teamId: team.id,
        kind: "files.uploaded",
        thingType: "file",
        thingId,
        data: { broken: true },
      })),
    );
    await uploadFile(owner.id, "Last");

    const latest = await readFeed(owner.id, { first: 1 });

    expect(titlesOf(latest)).toEqual(["Last"]);
    expect(latest.hasNext).toBe(true);

    const earlier = await readFeed(owner.id, { first: 1, after: latest.lastCursor });

    expect(titlesOf(earlier)).toEqual(["First"]);
    expect(earlier.hasNext).toBe(false);
  });

  it("gives nothing after a cursor that isn't one of the team's events", async () => {
    const theirs = await seedEstate();
    const { owner } = await seedEstate();

    await uploadFile(owner.id, "Ours");
    await uploadFile(theirs.owner.id, "Theirs");

    const { lastCursor } = await readFeed(theirs.owner.id);

    expect((await readFeed(owner.id, { first: 5, after: lastCursor })).events).toEqual([]);
    expect((await readFeed(owner.id, { first: 5, after: "not an id" })).events).toEqual([]);
    expect((await readFeed(owner.id, { first: 5, after: "99999999999" })).events).toEqual([]);
  });

  it("refuses a page of more than 100", async () => {
    const { owner } = await seedEstate();

    await expect(readFeed(owner.id, { first: 101 })).rejects.toThrow("BAD_REQUEST");
  });

  it("shows nothing of another team, even to someone who asks for its feed by id", async () => {
    const theirs = await seedEstate();
    const { owner: outsider } = await seedEstate();

    await uploadFile(theirs.owner.id, "Private");

    expect((await readFeed(outsider.id)).events).toEqual([]);

    const readById = async (userId: number) => {
      const result = await callFateAs(userId, {
        kind: "byId",
        type: "Feed",
        ids: [String(theirs.team.id)],
        select: ["events.title"],
      });

      return JSON.stringify(result);
    };

    expect(await readById(theirs.owner.id)).toContain("Private");
    expect(await readById(outsider.id)).not.toContain("Private");
  });
});

describe("events", () => {
  it("are not kept when the change they report is undone", async () => {
    const { owner, team } = await seedEstate();

    await db
      .transaction(async (tx) => {
        await recordEvent(tx, {
          kind: "files.uploaded",
          teamId: team.id,
          actor: { userId: owner.id },
          thingId: "file_1",
          data: { title: "Undone" },
        });

        throw new Error("undo");
      })
      .catch(() => null);

    expect((await readFeed(owner.id)).events).toEqual([]);
  });

  it("can't be changed or deleted, except with their whole team", async () => {
    const { owner, team } = await seedEstate();
    const isTeams = sql`"teamId" = ${team.id}`;

    await uploadFile(owner.id, "Kept");

    await expect(
      db.update(events).set({ actorName: "Someone else" }).where(isTeams),
    ).rejects.toThrow();
    await expect(db.delete(events).where(isTeams)).rejects.toThrow();
    expect(await db.$count(events, isTeams)).toBe(1);

    await db.delete(teams).where(sql`"id" = ${team.id}`);
    expect(await db.$count(events, isTeams)).toBe(0);
  });
});
