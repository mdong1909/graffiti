import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { DocumentStatus, IssueStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import {
  envelopeItems,
  envelopes,
  events,
  feedCommentReactions,
  feedComments,
  feedPosts,
  files,
  issueComments,
  issues,
  notifications,
  estates,
  tenders,
} from "../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../db/seed/documents";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { recordEvent } from "../../server/events/record-event";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import type { FateContext } from "../../server/fate/context";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { openPageAs } from "../../server/open-page-as";
import { recordCompleted } from "../esignature/pdf/record-completed.server";
import { completeDocumentWithToken } from "../esignature/signing/complete-document-with-token.server";
import { rejectDocumentWithToken } from "../esignature/signing/reject-document-with-token.server";
import { addUploadedPdf } from "../files/add-file.server";
import { createIssue, updateIssue } from "../issues/change-issue.server";
import { commentOnIssue } from "../issues/comments.server";
import { followContractsAndTenders } from "../issues/follow-contracts-and-tenders.server";
import { linkFile } from "../issues/link-things.server";
import { addPostFiles } from "./add-post-files.server";
import { addToPost } from "./add-to-post.server";
import { findPosts } from "./find-posts.server";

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
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  return { owner, council, team };
};

// Times are kept to the millisecond, and posts active in the same one are in no particular order. Tests that expect one
// thing after another wait for the clock to move on in between.
const inItsOwnMillisecond = async <Result>(doIt: () => Promise<Result>) => {
  const result = await doIt();

  await db.execute(sql`select pg_sleep(0.001)`);

  return result;
};

const uploadFile = async (userId: number, name: string, batchId?: string) =>
  await inItsOwnMillisecond(
    async () =>
      await addUploadedPdf(userId, {
        name: `${name}.pdf`,
        bytes: new Uint8Array([1]),
        preview: null,
        sample: null,
        batchId,
      }),
  );

const SELECT = [
  "readAt",
  "loadedAt",
  "newCount",
  "posts.id",
  "posts.activeAt",
  "posts.isOwn",
  "posts.album",
  "posts.count",
  "posts.issue",
  "posts.state",
  "posts.events",
  "posts.reactions",
  "posts.comments",
  "posts.canComment",
];

const ZPost = z.object({
  id: z.string(),
  activeAt: z.number(),
  isOwn: z.boolean(),
  album: z.string().nullable(),
  count: z.number(),
  issue: z.object({ title: z.string(), href: z.string() }).nullable(),
  state: z.object({ label: z.string(), tone: z.string() }).nullable(),
  events: z.array(
    z.object({
      kind: z.string(),
      actorName: z.string().nullable(),
      title: z.string(),
      sentence: z.string(),
      detail: z.string().nullable(),
      href: z.string().nullable(),
    }),
  ),
  reactions: z.array(
    z.object({
      emoji: z.string(),
      userId: z.number(),
    }),
  ),
  comments: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      canDelete: z.boolean(),
      reactions: z.array(
        z.object({
          emoji: z.string(),
          userId: z.number(),
        }),
      ),
    }),
  ),
  canComment: z.boolean(),
});

const ZFeed = z.object({
  readAt: z.number().nullable(),
  loadedAt: z.number(),
  newCount: z.number(),
  posts: z.object({
    items: z.array(
      z.object({
        cursor: z.string(),
        node: ZPost,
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
    selectionArgs: { posts: page },
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  const { posts, ...reading } = ZFeed.parse(result.data);

  return {
    ...reading,
    posts: posts.items.map(({ node }) => node),
    hasNext: posts.pagination.hasNext,
    lastCursor: posts.items.at(-1)?.cursor,
  };
};

type ItemEvent =
  | { kind: "equipment.retired"; thingId: string; data: { title: string; itemId: string | null } }
  | { kind: "equipment.itemsAdded"; thingId: string; data: { title: string; count: number } };

/** As if everything so far had happened that long before. Events can't be changed, except here. */
const makeEarlier = async (minutes: number) => {
  await db.transaction(async (tx) => {
    await tx.execute(sql`set local session_replication_role = replica`);
    await tx.update(events).set({
      createdAt: sql`${events.createdAt} - make_interval(mins => ${minutes})`,
    });
  });
};

const findFileId = async (estateId: number, name: string) => {
  const [{ id }] = await db
    .select({ id: files.id })
    .from(files)
    .where(and(eq(files.estateId, estateId), eq(files.name, name)));

  return id;
};

const titlesOf = (feed: Awaited<ReturnType<typeof readFeed>>) =>
  feed.posts.map(({ events: [{ title }] }) => title);

const act = async (
  userId: number,
  name: string,
  input: Record<string, string | number | boolean>,
) =>
  refusalCodeOf(
    await inItsOwnMillisecond(
      async () =>
        await callFateAs(userId, {
          kind: "mutation",
          name,
          input,
          select: ["id"],
        }),
    ),
  );

/** Something that has a post of its own, unlike an upload. */
const report = async (estateId: number, userId: number, title: string) =>
  await inItsOwnMillisecond(
    async () =>
      await db.transaction(async (tx) => {
        await recordEvent(tx, {
          kind: "equipment.itemsAdded",
          estateId,
          actor: { userId },
          thingId: `equipment_${title}`,
          data: { title, count: 1 },
        });
      }),
  );

const change = async (userId: number, name: string, id: string) => {
  const result = await callFateAs(userId, {
    kind: "mutation",
    name,
    input: { id },
    select: ["id"],
  });

  expect(refusalCodeOf(result)).toBeNull();
};

const openTender = async (userId: number, estateId: number, title: string) => {
  const [{ id }] = await db
    .insert(tenders)
    .values({
      estateId,
      createdById: userId,
      title,
      description: "",
      closesAt: new Date(Date.now() + 60 * 60 * 1000),
    })
    .returning();

  return id;
};

const sendContract = async ({ owner, team }: Awaited<ReturnType<typeof seedEstate>>) => {
  const { document, recipients } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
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
  it("says who uploaded a file, links it only while it can be opened, and leaves its trips to the trash to Files", async () => {
    const { owner, council } = await seedEstate();
    const { id } = await uploadFile(owner.id, "Lift contract");
    const uploaded = {
      kind: "files.uploaded",
      actorName: "Namey McFakerson",
      title: "Lift contract",
      sentence: "{actor} uploaded {target}",
      detail: null,
    };
    const readEvents = async () => (await readFeed(council.id)).posts.map((post) => post.events);

    await change(owner.id, "file.trash", id);
    expect(await readEvents()).toEqual([[{ ...uploaded, href: null }]]);

    await change(owner.id, "file.restore", id);
    expect(await readEvents()).toEqual([[{ ...uploaded, href: `/files?file=${id}` }]]);
  });

  it("names a signer from outside, who has no account", async () => {
    const estate = await seedEstate();
    const { id, title, fileId, signer } = await sendContract(estate);

    await completeDocumentWithToken({
      token: signer.token,
      id,
      agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    });

    const { posts } = await readFeed(estate.owner.id);
    const shown = posts.map((post) => post.events[0]);

    expect(shown[0]).toEqual({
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
      input: { estateId: estate.team.id, envelopeId: id.id },
      select: ["id"],
    });

    const { posts } = await readFeed(estate.owner.id);
    const shown = posts.map((post) => post.events[0]);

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

    const { posts } = await readFeed(estate.owner.id);
    const shown = posts.map((post) => post.events[0]);

    expect(shown[0]).toMatchObject({
      sentence: "{actor} refused to sign {target}",
      detail: "Ask {actor} about {target}",
    });
  });

  it("carries on after the last post shown, though newer ones came in since, until there are no more", async () => {
    const { owner, team } = await seedEstate();

    await report(team.id, owner.id, "First");
    await report(team.id, owner.id, "Second");
    await report(team.id, owner.id, "Third");

    const latest = await readFeed(owner.id, { first: 2 });

    expect(titlesOf(latest)).toEqual(["Third", "Second"]);
    expect(latest.hasNext).toBe(true);

    await report(team.id, owner.id, "Fourth");

    const earlier = await readFeed(owner.id, { first: 2, after: latest.lastCursor });

    expect(titlesOf(earlier)).toEqual(["First"]);
    expect(earlier.hasNext).toBe(false);
  });

  it("carries on from where the last post was, though it has moved down since", async () => {
    const { owner, team } = await seedEstate();

    for (const title of ["First", "Second", "Third"]) {
      await report(team.id, owner.id, title);
    }

    const [, , first] = (await readFeed(owner.id)).posts;

    await act(owner.id, "feedPost.comment", { id: first.id, text: "Wrong post" });

    const latest = await readFeed(owner.id, { first: 1 });

    expect(titlesOf(latest)).toEqual(["First"]);

    await act(owner.id, "feedPost.deleteComment", {
      id: first.id,
      commentId: latest.posts[0].comments[0].id,
    });

    const earlier = await readFeed(owner.id, { first: 2, after: latest.lastCursor });

    expect(titlesOf(earlier)).toEqual(["Third", "Second"]);
  });

  it("goes on past events it can't read", async () => {
    const { owner, team } = await seedEstate();

    await report(team.id, owner.id, "First");
    await db.transaction(async (tx) => {
      const broken = await tx
        .insert(events)
        .values(
          ["file_1", "file_2", "file_3"].map((thingId) => ({
            estateId: team.id,
            kind: "files.replaced",
            thingType: "file",
            thingId,
            data: { broken: true },
          })),
        )
        .returning();

      for (const event of broken) {
        await addToPost(tx, event);
      }
    });
    await report(team.id, owner.id, "Last");

    const latest = await readFeed(owner.id, { first: 1 });

    expect(titlesOf(latest)).toEqual(["Last"]);
    expect(latest.hasNext).toBe(true);

    const earlier = await readFeed(owner.id, { first: 1, after: latest.lastCursor });

    expect(titlesOf(earlier)).toEqual(["First"]);
    expect(earlier.hasNext).toBe(false);
  });

  it("gives nothing after what isn't a cursor, and only the reader's own team's after another's", async () => {
    const theirs = await seedEstate();
    const { owner, team } = await seedEstate();

    await report(team.id, owner.id, "Ours");
    await report(theirs.team.id, theirs.owner.id, "Theirs");

    const { lastCursor } = await readFeed(theirs.owner.id);

    expect(titlesOf(await readFeed(owner.id, { first: 5, after: lastCursor }))).toEqual(["Ours"]);
    expect((await readFeed(owner.id, { first: 5, after: "not an id" })).posts).toEqual([]);
    expect((await readFeed(owner.id, { first: 5, after: "99999999999" })).posts).toEqual([]);
  });

  it("refuses a page of more than 50", async () => {
    const { owner } = await seedEstate();

    await expect(readFeed(owner.id, { first: 51 })).rejects.toThrow("BAD_REQUEST");
  });

  it("shows nothing of another team, even to someone who asks for its feed by id", async () => {
    const theirs = await seedEstate();
    const { owner: outsider } = await seedEstate();

    await uploadFile(theirs.owner.id, "Private");

    expect((await readFeed(outsider.id)).posts).toEqual([]);

    const readById = async (userId: number) => {
      const result = await callFateAs(userId, {
        kind: "byId",
        type: "Feed",
        ids: [String(theirs.team.id)],
        select: ["posts.events"],
      });

      return JSON.stringify(result);
    };

    expect(await readById(theirs.owner.id)).toContain("Private");
    expect(await readById(outsider.id)).not.toContain("Private");
  });
});

const readPostFiles = async (userId: number, page: { first: number; after?: string }) => {
  const result = await callFateAs(userId, {
    kind: "query",
    name: "feed",
    select: ["posts.files.id", "posts.files.name"],
    selectionArgs: { posts: page },
  });
  const { posts } = z
    .object({
      posts: z.object({
        items: z.array(
          z.object({
            cursor: z.string(),
            node: z.object({
              files: z.object({
                items: z.array(z.object({ node: z.object({ name: z.string() }) })),
              }),
            }),
          }),
        ),
      }),
    })
    .parse(result.ok ? result.data : null);

  return {
    names: posts.items.map(({ node }) => node.files.items.map((file) => file.node.name)),
    lastCursor: posts.items.at(-1)?.cursor,
  };
};

/** A file with a post of its own in `estateId`, as a new version had before only uploads were posted. */
const postFile = async (estateId: number, userId: number, file: { id: string; name: string }) =>
  await inItsOwnMillisecond(
    async () =>
      await db.transaction(async (tx) => {
        const [event] = await tx
          .insert(events)
          .values({
            estateId,
            kind: "files.replaced",
            actorId: userId,
            thingType: "file",
            thingId: file.id,
            data: { title: file.name },
          })
          .returning();

        await addToPost(tx, event);
      }),
  );

describe("the files of posts", () => {
  it("come with each page of the feed", async () => {
    const { owner, council, team } = await seedEstate();

    for (const name of ["Older", "Newer"]) {
      await postFile(team.id, owner.id, await seedFile({ estateId: team.id, name }));
    }

    const first = await readPostFiles(council.id, { first: 1 });

    expect(first.names).toEqual([["Newer"]]);
    expect((await readPostFiles(council.id, { first: 1, after: first.lastCursor })).names).toEqual([
      ["Older"],
    ]);
  });

  it("leave out one in the trash, even for who put it there, and one of another team", async () => {
    const { owner, team } = await seedEstate();
    const other = await seedEstate();
    const theirs = await seedFile({ estateId: other.team.id, name: "Not ours" });
    const { id } = await uploadFile(owner.id, "Old minutes");

    await postFile(team.id, owner.id, theirs);
    expect((await readPostFiles(owner.id, { first: 5 })).names).toEqual([[], ["Old minutes"]]);

    await change(owner.id, "file.trash", id);
    expect((await readPostFiles(owner.id, { first: 5 })).names).toEqual([[], []]);
  });

  it("are all of an album's, the last uploaded first, though it shows only a few", async () => {
    const { owner } = await seedEstate();
    const ids: Array<string> = [];

    for (const name of ["One", "Two", "Three", "Four", "Five", "Six"]) {
      ids.push((await uploadFile(owner.id, name, "together")).id);
    }

    await uploadFile(owner.id, "Later", "later");
    await change(owner.id, "file.trash", ids[1]);

    expect((await readPostFiles(owner.id, { first: 5 })).names).toEqual([
      ["Later"],
      ["Six", "Five", "Four", "Three", "One"],
    ]);
  });

  it("come with whatever is asked of them, more than a post shows too", async () => {
    const { owner } = await seedEstate();

    await uploadFile(owner.id, "Lift contract");

    const readFirst = async (fields: Array<string>) => {
      const result = await callFateAs(owner.id, {
        kind: "query",
        name: "feed",
        select: fields.map((field) => `posts.files.${field}`),
        selectionArgs: { posts: { first: 1 } },
      });

      return JSON.stringify(result);
    };

    expect(await readFirst(["name", "addedBy"])).toContain('"name":"Lift contract"');

    const whole = await readFirst(["name", "canDelete", "status"]);

    expect(whole).toContain('"name":"Lift contract"');
    expect(whole).toContain('"canDelete":true');
  });

  it("are kept from someone who may read the feed but not see files", async () => {
    const { owner, council, team } = await seedEstate();

    await postFile(team.id, owner.id, await seedFile({ estateId: team.id, name: "Lift contract" }));

    const namesFor = async (role: EstateMemberRole) => {
      const member = { estateId: team.id, role, isAdmin: false, vendorId: null };
      const ctx: FateContext = {
        viewer: { ...council, twoFactorEnabled: false, banned: false },
        session: null,
        getMembership: async () => member,
        metadata: { requestMetadata: {}, source: "app", auth: "session" },
      };
      const posts = await findPosts(
        {
          estateId: team.id,
          role: EstateMemberRole.COUNCIL,
          isAdmin: false,
          vendorId: null,
          userId: council.id,
        },
        { take: 5 },
      );
      const withFiles = await addPostFiles(ctx, posts, { fields: ["name"] });

      return withFiles.map(({ files }) => files.map(({ name }) => name));
    };

    expect(await namesFor(EstateMemberRole.COUNCIL)).toEqual([["Lift contract"]]);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both roles there are may see files
    expect(await namesFor("TENANT" as EstateMemberRole)).toEqual([[]]);
  });

  it("are all that home loads, with the one its address opens", async () => {
    const { owner, council, team } = await seedEstate();

    await postFile(team.id, owner.id, await seedFile({ estateId: team.id, name: "On a post" }));

    const quiet = await seedFile({ estateId: team.id, name: "On no post" });
    const home = await (await openPageAs(council.id, "/")).text();

    expect(home).toContain("On a post");
    expect(home).not.toContain(quiet.id);
    expect(await (await openPageAs(council.id, `/?file=${quiet.id}`)).text()).toContain(
      "On no post",
    );
    expect((await openPageAs(council.id, "/?file=gone")).status).toBe(200);
  });
});

describe("posts", () => {
  it("puts what one person uploaded together in one post, and what they uploaded later in another", async () => {
    const { owner, council } = await seedEstate();

    await uploadFile(owner.id, "First", "together");
    await uploadFile(owner.id, "Second", "together");
    await uploadFile(council.id, "Third", "together");
    await uploadFile(owner.id, "Fourth", "later");

    const { posts } = await readFeed(owner.id);

    expect(posts).toMatchObject([
      { album: null, count: 1, isOwn: true, events: [{ title: "Fourth" }] },
      { album: null, count: 1, isOwn: false, events: [{ title: "Third" }] },
      {
        album: "2 files",
        count: 2,
        isOwn: true,
        events: [{ title: "Second" }, { title: "First" }],
      },
    ]);
  });

  it("move to the top with a comment, but not with a reaction", async () => {
    const { owner, council, team } = await seedEstate();

    await report(team.id, owner.id, "First");
    await report(team.id, owner.id, "Second");

    const [, first] = (await readFeed(owner.id)).posts;

    expect(
      await act(council.id, "feedPost.react", { id: first.id, emoji: "👍", isOn: true }),
    ).toBeNull();
    expect(titlesOf(await readFeed(owner.id))).toEqual(["Second", "First"]);

    expect(
      await act(council.id, "feedPost.comment", { id: first.id, text: " Thanks " }),
    ).toBeNull();

    const { posts } = await readFeed(owner.id);

    expect(posts[0]).toMatchObject({
      id: first.id,
      isOwn: false,
      reactions: [{ emoji: "👍", userId: council.id }],
      comments: [{ text: "Thanks" }],
    });
  });

  it("stay with who was active last when an earlier event is recorded late", async () => {
    const { owner, council, team } = await seedEstate();

    await report(team.id, owner.id, "First");

    const [{ id }] = (await readFeed(owner.id)).posts;

    await act(council.id, "feedPost.comment", { id, text: "Thanks" });

    const [commented] = (await readFeed(owner.id)).posts;

    await db.transaction(async (tx) => {
      const [event] = await tx.select().from(events).where(eq(events.estateId, team.id));
      const [late] = await tx
        .insert(events)
        .values({
          estateId: team.id,
          kind: event.kind,
          thingType: event.thingType,
          thingId: event.thingId,
          actorId: owner.id,
          data: event.data,
          createdAt: event.createdAt,
        })
        .returning();

      await addToPost(tx, late);
    });

    expect((await readFeed(owner.id)).posts).toMatchObject([
      { id, activeAt: commented.activeAt, isOwn: false },
    ]);
  });

  it("go back down when the comment that moved them is deleted", async () => {
    const { owner, team } = await seedEstate();

    await report(team.id, owner.id, "First");
    await report(team.id, owner.id, "Second");

    const [, first] = (await readFeed(owner.id)).posts;

    await act(owner.id, "feedPost.comment", { id: first.id, text: "Wrong post" });

    const [{ comments }] = (await readFeed(owner.id)).posts;

    await act(owner.id, "feedPost.deleteComment", { id: first.id, commentId: comments[0].id });

    const after = await readFeed(owner.id);

    expect(titlesOf(after)).toEqual(["Second", "First"]);
    expect(after.posts[1]).toEqual(first);
  });

  it("go back down when a comment on their issue is deleted, and go when it was all they were about", async () => {
    const { owner, council, team } = await seedEstate();
    const issueId = await inItsOwnMillisecond(
      async () => await createIssue(owner.id, { title: "Fix the gate", description: "" }),
    );

    // A tender from before they got issues: its issue has no post until something happens.
    await openTender(owner.id, team.id, "Roof");
    await followContractsAndTenders();

    const before = await readFeed(owner.id);
    const all = await db.select().from(issues).where(eq(issues.estateId, team.id));

    for (const { id } of all) {
      await inItsOwnMillisecond(
        async () => await commentOnIssue(council.id, { id, text: "Oops", fileIds: [] }),
      );
    }

    expect(all.map(({ id }) => id)).toContain(issueId);
    expect((await readFeed(owner.id)).posts).toHaveLength(before.posts.length + 1);

    const comments = await db
      .select()
      .from(issueComments)
      .where(eq(issueComments.authorId, council.id));

    // From home, where one of them takes its whole post with it.
    for (const { id, issueId } of comments) {
      const [post] = await db.select().from(feedPosts).where(eq(feedPosts.thingId, issueId));

      expect(
        await act(council.id, "feedPost.deleteComment", { id: post.id, commentId: id }),
      ).toBeNull();
    }

    expect((await readFeed(owner.id)).posts).toEqual(before.posts);
  });

  it("are about the issue a contract is followed as, from when it's sent until it's signed", async () => {
    const { owner, council, team } = await seedEstate();
    const contract = await sendContract({ owner, council, team });

    await inItsOwnMillisecond(
      async () =>
        await db.transaction(async (tx) => {
          await recordEvent(tx, {
            kind: "esignature.sent",
            estateId: team.id,
            actor: { userId: owner.id },
            thingId: contract.id.id,
            data: { title: contract.title, signerCount: 1 },
          });
        }),
    );

    const readContractPosts = async () =>
      (await readFeed(council.id)).posts.filter(({ issue }) => issue !== null);

    expect(await readContractPosts()).toMatchObject([
      {
        issue: { title: `Get ${contract.title} signed`, href: "/issues?issue=1" },
        state: { label: "In progress" },
        events: [{ kind: "esignature.sent", href: `/files?file=${contract.fileId}` }],
      },
    ]);

    await db.transaction(async (tx) => {
      await tx
        .update(envelopes)
        .set({ status: DocumentStatus.COMPLETED })
        .where(eq(envelopes.id, contract.id.id));
      await recordCompleted(tx, {
        envelopeId: contract.id.id,
        previousStatus: DocumentStatus.PENDING,
      });
    });

    const posts = await readContractPosts();

    expect(posts).toMatchObject([{ state: { label: "Done" } }]);
    expect(posts[0].events.map(({ kind }) => kind)).toEqual([
      "esignature.completed",
      "esignature.sent",
    ]);
  });

  it("say once whom one person invited in a row, and separately whom someone else did", async () => {
    const { owner, council, team } = await seedEstate();
    const tenderId = await openTender(owner.id, team.id, "Roof");
    const invite = async (userId: number, ...vendors: Array<string>) =>
      await inItsOwnMillisecond(
        async () =>
          await db.transaction(async (tx) => {
            await recordEvent(tx, {
              kind: "tenders.invited",
              estateId: team.id,
              actor: { userId },
              thingId: tenderId,
              data: { title: "Roof", vendors },
            });
          }),
      );
    const readSentences = async () =>
      (await readFeed(owner.id)).posts.map((post) => post.events.map(({ sentence }) => sentence));

    await invite(owner.id, "Acme");
    await invite(owner.id, "Bolt", "Crane");
    await invite(owner.id, "Drill");
    expect(await readSentences()).toEqual([["{actor} invited 4 vendors to bid for {target}"]]);

    await invite(council.id, "Elm");
    expect(await readSentences()).toEqual([
      ["{actor} invited Elm to bid for {target}", "{actor} invited 4 vendors to bid for {target}"],
    ]);

    // Each keeps its own event, for the tender's activity.
    expect(await db.$count(events, eq(events.kind, "tenders.invited"))).toBe(4);
  });

  it("say once what one person does to many pieces of equipment, or adds to one in a row", async () => {
    const { owner, council, team } = await seedEstate();
    const about = { estateId: team.id, actor: { userId: owner.id } };
    const tell = async (event: ItemEvent) =>
      await inItsOwnMillisecond(
        async () =>
          await db.transaction(async (tx) => {
            await recordEvent(tx, { ...about, ...event });
          }),
      );

    const retire = async (thingId: string, itemId: string | null, title: string) => {
      await tell({ kind: "equipment.retired", thingId, data: { title, itemId } });
    };

    // Two items of one tile with the same name, one of them again under a new name, and a whole tile.
    await retire("equipment_pump", "equipment_item_1", "Pump");
    await retire("equipment_pump", "equipment_item_2", "Pump");
    await retire("equipment_pump", "equipment_item_2", "Old pump");
    await retire("equipment_lift", null, "Lift");
    await tell({
      kind: "equipment.itemsAdded",
      thingId: "equipment_lamp",
      data: { title: "Lamp", count: 2 },
    });
    await tell({
      kind: "equipment.itemsAdded",
      thingId: "equipment_lamp",
      data: { title: "Lamp", count: 3 },
    });

    const { posts } = await readFeed(owner.id);

    expect(posts).toMatchObject([
      { album: null, events: [{ sentence: "{actor} added 5 to {target}" }] },
      {
        album: "3 pieces of equipment",
        count: 3,
        events: [{ title: "Lift" }, { title: "Old pump" }, { title: "Pump" }],
      },
    ]);

    // The bell calls it the same.
    await act(council.id, "feedPost.comment", { id: posts[1].id, text: "Good" });

    const [told] = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, owner.id), eq(notifications.kind, "feed.commented")));

    expect(told.data).toMatchObject({ title: "3 pieces of equipment" });
  });

  it("say only where an issue ended up when one person moves it several times in a row", async () => {
    const { owner, council } = await seedEstate();
    const id = await createIssue(owner.id, { title: "Fix the gate", description: "" });
    const move = async (userId: number, status: IssueStatus) =>
      await inItsOwnMillisecond(async () => await updateIssue(userId, { id, status }));
    const readKinds = async () =>
      (await readFeed(owner.id)).posts.map((post) => post.events.map(({ kind }) => kind));

    await move(owner.id, IssueStatus.DOING);
    await move(owner.id, IssueStatus.DONE);
    await move(owner.id, IssueStatus.DOING);
    expect(await readKinds()).toEqual([["issues.reopened", "issues.opened"]]);

    await move(council.id, IssueStatus.DONE);
    expect(await readKinds()).toEqual([["issues.finished", "issues.reopened", "issues.opened"]]);

    // The issue's own activity still has every one.
    expect(await db.$count(events, eq(events.thingId, id))).toBe(5);
  });

  it("say again what someone does more than 10 minutes later", async () => {
    const { owner } = await seedEstate();
    const id = await createIssue(owner.id, { title: "Fix the gate", description: "" });

    await updateIssue(owner.id, { id, status: IssueStatus.DOING });
    await makeEarlier(11);
    await updateIssue(owner.id, { id, status: IssueStatus.DONE });

    const [post] = (await readFeed(owner.id)).posts;

    expect(post.events.map(({ kind }) => kind)).toEqual([
      "issues.finished",
      "issues.started",
      "issues.opened",
    ]);
  });

  it("say once which files were put on an issue in a row, and not that they were uploaded", async () => {
    const { owner, council, team } = await seedEstate();
    const id = await createIssue(owner.id, { title: "Fix the gate", description: "" });

    await uploadFile(owner.id, "Quote");
    await uploadFile(owner.id, "Photo");
    await uploadFile(owner.id, "Minutes");
    await uploadFile(council.id, "Plan");

    for (const name of ["Quote", "Photo", "Plan"]) {
      const fileId = await findFileId(team.id, name);

      await inItsOwnMillisecond(async () => await linkFile(owner.id, { id, fileId }));
    }

    // Someone else uploaded the plan, so that stays news.
    expect((await readFeed(owner.id)).posts).toMatchObject([
      {
        issue: { title: "Fix the gate" },
        events: [
          { sentence: "{actor} added Plan and 2 more to {target}" },
          { kind: "issues.opened" },
        ],
      },
      { events: [{ title: "Plan" }] },
      { album: null, count: 1, events: [{ title: "Minutes" }] },
    ]);
  });

  it("keep an upload someone responded to, or from over an hour before, once it's on an issue", async () => {
    const { owner, council, team } = await seedEstate();
    const id = await createIssue(owner.id, { title: "Fix the gate", description: "" });

    await uploadFile(owner.id, "Quote");
    await uploadFile(council.id, "Plan");

    const upload = (await readFeed(council.id)).posts.find(
      ({ events: [{ title }] }) => title === "Quote",
    );

    expect(
      await act(council.id, "feedPost.comment", { id: upload?.id ?? "", text: "Too much" }),
    ).toBeNull();
    await linkFile(owner.id, { id, fileId: await findFileId(team.id, "Quote") });
    await makeEarlier(61);
    await linkFile(council.id, { id, fileId: await findFileId(team.id, "Plan") });

    const titles = titlesOf(await readFeed(owner.id));

    expect(titles.toSorted()).toEqual(["Fix the gate", "Plan", "Quote"]);
  });

  it("take each person's reaction once, and only their own back", async () => {
    const { owner, council, team } = await seedEstate();

    await report(team.id, owner.id, "First");

    const [{ id }] = (await readFeed(owner.id)).posts;
    const react = async (userId: number, isOn: boolean) =>
      await act(userId, "feedPost.react", { id, emoji: "🎉", isOn });

    await react(owner.id, true);
    await react(owner.id, true);
    await react(council.id, true);
    await react(owner.id, false);

    expect((await readFeed(owner.id)).posts[0].reactions).toEqual([
      { emoji: "🎉", userId: council.id },
    ]);
    expect(await act(owner.id, "feedPost.react", { id, emoji: "<b>", isOn: true })).toBe(
      "VALIDATION_ERROR",
    );
  });

  it("answer a response with the reactions and comments the feed then shows", async () => {
    const { owner, team } = await seedEstate();

    await report(team.id, owner.id, "First");
    await createIssue(owner.id, { title: "Fix the gate", description: "" });

    for (const { id } of (await readFeed(owner.id)).posts) {
      await act(owner.id, "feedPost.comment", { id, text: "Look" });

      const answer = await callFateAs(owner.id, {
        kind: "mutation",
        name: "feedPost.react",
        input: { id, emoji: "🎉", isOn: true },
        // As the browser asks, which has shown the reaction already.
        select: ["id", "reactions", "comments", "reactions.emoji", "reactions.userId"],
      });
      const shown = (await readFeed(owner.id)).posts.find((post) => post.id === id);

      expect(shown?.comments).toHaveLength(1);
      expect(answer).toMatchObject({
        ok: true,
        data: {
          id,
          reactions: [{ emoji: "🎉", userId: owner.id }],
          comments: shown?.comments,
        },
      });
    }
  });

  it("take reactions to a comment, an issue's too, and forget them with it", async () => {
    const { owner, council, team } = await seedEstate();

    await report(team.id, owner.id, "First");
    await createIssue(owner.id, { title: "Fix the gate", description: "" });

    for (const { id } of (await readFeed(owner.id)).posts) {
      await act(owner.id, "feedPost.comment", { id, text: "Look" });

      const readComments = async () =>
        (await readFeed(owner.id)).posts.find((post) => post.id === id)?.comments;
      const [{ id: commentId }] = (await readComments()) ?? [];
      const react = async (userId: number, isOn: boolean) =>
        await act(userId, "feedPost.reactToComment", { id, commentId, emoji: "🎉", isOn });

      expect(await react(owner.id, true)).toBeNull();
      expect(await react(council.id, true)).toBeNull();
      expect(await react(council.id, true)).toBeNull();
      expect(await react(owner.id, false)).toBeNull();
      expect(await readComments()).toMatchObject([
        { reactions: [{ emoji: "🎉", userId: council.id }] },
      ]);

      await act(owner.id, "feedPost.deleteComment", { id, commentId });

      expect(await react(council.id, true)).toBe("NOT_FOUND");
      expect(
        await db.$count(feedCommentReactions, eq(feedCommentReactions.commentId, commentId)),
      ).toBe(0);
    }
  });

  it("keep a comment on an issue's post with the issue", async () => {
    const { owner, council } = await seedEstate();
    const issueId = await createIssue(owner.id, { title: "Fix the gate", description: "" });
    const [{ id }] = (await readFeed(council.id)).posts;

    expect(await act(council.id, "feedPost.comment", { id, text: "Called them" })).toBeNull();

    const kept = await db
      .select({
        issueId: issueComments.issueId,
        authorId: issueComments.authorId,
      })
      .from(issueComments)
      .where(eq(issueComments.issueId, issueId));

    expect(kept).toEqual([{ issueId, authorId: council.id }]);
    expect((await readFeed(owner.id)).posts).toMatchObject([
      { id, isOwn: false, comments: [{ text: "Called them" }] },
    ]);
    expect(await db.$count(feedComments, eq(feedComments.postId, id))).toBe(0);
  });

  it("let nobody but its author and an admin delete a comment", async () => {
    const { owner, council, team } = await seedEstate();
    const other = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

    await report(team.id, owner.id, "First");

    const [{ id }] = (await readFeed(owner.id)).posts;

    await act(council.id, "feedPost.comment", { id, text: "Mine" });

    const readComments = async (userId: number) => (await readFeed(userId)).posts[0].comments;
    const [{ id: commentId }] = await readComments(council.id);

    expect(await readComments(council.id)).toMatchObject([{ canDelete: true }]);
    expect(await readComments(other.id)).toMatchObject([{ canDelete: false }]);
    expect(await act(other.id, "feedPost.deleteComment", { id, commentId })).toBe("UNAUTHORIZED");
    expect(await readComments(owner.id)).toMatchObject([{ canDelete: true }]);
    expect(await act(owner.id, "feedPost.deleteComment", { id, commentId })).toBeNull();
    expect(await readComments(owner.id)).toEqual([]);
  });

  it("can't be read, reacted to or commented on from another team", async () => {
    const { owner, team } = await seedEstate();
    const { owner: outsider, team: theirTeam } = await seedEstate();

    await report(team.id, owner.id, "Private");
    await report(theirTeam.id, outsider.id, "Theirs");

    const [{ id }] = (await readFeed(owner.id)).posts;
    const [theirs] = (await readFeed(outsider.id)).posts;

    await act(owner.id, "feedPost.comment", { id, text: "Between us" });

    const [{ comments }] = (await readFeed(owner.id)).posts;

    expect(await act(outsider.id, "feedPost.react", { id, emoji: "👍", isOn: true })).toBe(
      "NOT_FOUND",
    );
    expect(await act(outsider.id, "feedPost.comment", { id, text: "Hello" })).toBe("NOT_FOUND");
    // Their own post, with the id of a comment on someone else's.
    expect(
      await act(outsider.id, "feedPost.deleteComment", {
        id: theirs.id,
        commentId: comments[0].id,
      }),
    ).toBe("NOT_FOUND");

    for (const postId of [id, theirs.id]) {
      expect(
        await act(outsider.id, "feedPost.reactToComment", {
          id: postId,
          commentId: comments[0].id,
          emoji: "👍",
          isOn: true,
        }),
      ).toBe("NOT_FOUND");
    }

    const read = await callFateAs(outsider.id, {
      kind: "byId",
      type: "FeedPost",
      ids: [id],
      select: ["comments"],
    });

    expect(JSON.stringify(read)).not.toContain("Between us");
    expect((await readFeed(owner.id)).posts[0].comments).toHaveLength(1);
  });
});

describe("feed.read", () => {
  it("counts what others did since, and not one's own", async () => {
    const { owner, council, team } = await seedEstate();

    await report(team.id, owner.id, "First");

    const before = await readFeed(council.id);

    expect(before).toMatchObject({ readAt: null, newCount: 0 });

    await act(council.id, "feed.read", { upTo: before.loadedAt });
    await report(team.id, owner.id, "Second");
    await report(team.id, council.id, "Third");

    expect(await readFeed(council.id)).toMatchObject({ readAt: before.loadedAt, newCount: 1 });

    const [, , first] = (await readFeed(owner.id)).posts;

    await act(owner.id, "feedPost.comment", { id: first.id, text: "Look again" });

    const after = await readFeed(council.id);

    expect(after.newCount).toBe(2);

    await act(council.id, "feed.read", { upTo: after.loadedAt });
    expect((await readFeed(council.id)).newCount).toBe(0);
    expect((await readFeed(owner.id)).readAt).toBeNull();
  });

  it("never goes back, nor past now", async () => {
    const { owner } = await seedEstate();
    const { loadedAt } = await readFeed(owner.id);

    await act(owner.id, "feed.read", { upTo: loadedAt + 1_000_000_000 });

    const { readAt, loadedAt: later } = await readFeed(owner.id);

    expect(readAt).toBeGreaterThanOrEqual(loadedAt);
    expect(readAt).toBeLessThanOrEqual(later);

    await act(owner.id, "feed.read", { upTo: 0 });
    expect((await readFeed(owner.id)).readAt).toBe(readAt);
  });
});

describe("events", () => {
  it("are not kept when the change they report is undone", async () => {
    const { owner, team } = await seedEstate();

    await db
      .transaction(async (tx) => {
        await recordEvent(tx, {
          kind: "files.uploaded",
          estateId: team.id,
          actor: { userId: owner.id },
          thingId: "file_1",
          data: { title: "Undone" },
        });

        throw new Error("undo");
      })
      .catch(() => null);

    expect((await readFeed(owner.id)).posts).toEqual([]);
  });

  it("can't be changed or deleted, except with their whole team", async () => {
    const { owner, team } = await seedEstate();
    const isTeams = sql`"estateId" = ${team.id}`;

    await uploadFile(owner.id, "Kept");

    await expect(
      db.update(events).set({ actorName: "Someone else" }).where(isTeams),
    ).rejects.toThrow();
    await expect(db.delete(events).where(isTeams)).rejects.toThrow();
    expect(await db.$count(events, isTeams)).toBe(1);

    await db.delete(estates).where(sql`"id" = ${team.id}`);
    expect(await db.$count(events, isTeams)).toBe(0);
  });
});
