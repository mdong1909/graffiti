import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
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
import { feedPageId } from "./page-id";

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
  await addUploadedPdf(userId, { name: `${name}.pdf`, bytes: new Uint8Array([1]), preview: null });

const SELECT = [
  "total",
  "events.tool",
  "events.actorName",
  "events.title",
  "events.sentence",
  "events.detail",
  "events.href",
];

const ZFeed = z.object({
  total: z.number(),
  events: z.object({
    items: z.array(
      z.object({
        node: z.object({
          tool: z.string(),
          actorName: z.string().nullable(),
          title: z.string(),
          sentence: z.string(),
          detail: z.string().nullable(),
          href: z.string().nullable(),
        }),
      }),
    ),
  }),
});

const readFeed = async (userId: number, args: object = {}) => {
  const result = await callFateAs(userId, {
    kind: "query",
    name: "feed",
    args,
    select: SELECT,
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  const { total, events: list } = ZFeed.parse(result.data);

  return { total, events: list.items.map(({ node }) => node) };
};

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

    const { total, events: shown } = await readFeed(council.id);

    expect(total).toBe(3);
    expect(shown.map(({ sentence }) => sentence)).toEqual([
      "{actor} restored {target} from the trash",
      "{actor} moved {target} to the trash",
      "{actor} uploaded {target}",
    ]);
    expect(shown[2]).toEqual({
      tool: "files",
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

    await completeDocumentWithToken({ token: signer.token, id });

    const { events: shown } = await readFeed(estate.owner.id);

    expect(shown[0]).toEqual({
      tool: "esignature",
      actorName: signer.name || signer.email,
      title,
      sentence: "{actor} signed {target}",
      detail: null,
      href: `/files?file=${fileId}`,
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

  it("comes in pages, and a page past the end is the last one", async () => {
    const estate = await seedEstate();

    await uploadFile(estate.owner.id, "First");
    await uploadFile(estate.owner.id, "Second");
    await uploadFile(estate.owner.id, "Third");

    const second = await readFeed(estate.owner.id, { page: 2, perPage: 2 });

    expect(second.total).toBe(3);
    expect(second.events.map(({ title }) => title)).toEqual(["First"]);

    const pastTheEnd = await readFeed(estate.owner.id, { page: 9, perPage: 2 });

    expect(pastTheEnd.events).toEqual(second.events);
  });

  it("shows nothing of another team, even to someone who asks for its page by id", async () => {
    const theirs = await seedEstate();
    const { owner: outsider } = await seedEstate();

    await uploadFile(theirs.owner.id, "Private");

    expect((await readFeed(outsider.id)).total).toBe(0);

    const readById = async (userId: number) => {
      const result = await callFateAs(userId, {
        kind: "byId",
        type: "FeedPage",
        ids: [feedPageId(theirs.team.id, {})],
        select: ["total"],
      });

      return JSON.stringify(result);
    };

    expect(await readById(theirs.owner.id)).toContain('"total":1');
    expect(await readById(outsider.id)).not.toContain('"total"');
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

    expect((await readFeed(owner.id)).total).toBe(0);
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
