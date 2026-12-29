import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import {
  events,
  files,
  issueCommentTexts,
  issueReferences,
  issues,
  estateGlobalSettings,
  estateMembers,
  estates,
} from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import type { FateResult } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { getActiveMembership } from "../../server/team/get-active-team";
import { findPosts } from "../feed/find-posts.server";
import { reportQuietIssues } from "./report-quiet.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess();
});

afterAll(async () => {
  await testDb.dispose();
});

const DAY = 24 * 60 * 60 * 1000;

const ZIssue = z.object({
  id: z.string(),
  number: z.number(),
  status: z.string(),
  ownerId: z.number(),
  isUnread: z.boolean(),
  news: z.string(),
  followers: z.array(z.object({ userId: z.number() })),
  categories: z.array(z.object({ name: z.string() })),
  activity: z.object({
    entries: z.array(
      z.object({
        id: z.string(),
        kind: z.string(),
        text: z.string(),
        earlierTexts: z.array(z.string()),
        isEdited: z.boolean(),
        deletedBy: z.string().nullable(),
        isErased: z.boolean(),
      }),
    ),
    files: z.array(z.object({ id: z.string() })),
    mentionedIn: z.array(z.object({ number: z.number(), title: z.string() })),
  }),
});

const SELECT = Object.keys(ZIssue.shape);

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

  return { admin, agent, council, estateId: team.id };
};

const mutate = async (userId: number | null, name: string, input: unknown) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `issue.${name}`,
    input,
    select: SELECT,
  });

const issueOf = (result: FateResult) => {
  if (!result.ok) {
    throw new Error(result.error.message);
  }

  return ZIssue.parse(result.data);
};

const open = async (userId: number, title = "Fix the gate") =>
  issueOf(await mutate(userId, "create", { title }));

const read = async (userId: number, id: string) =>
  issueOf(await callFateAs(userId, { kind: "query", name: "issue", args: { id }, select: SELECT }));

const comment = async (userId: number, id: string, text: string, fileIds: Array<string> = []) => {
  const issue = issueOf(await mutate(userId, "comment", { id, text, fileIds }));

  return assertFound(
    issue.activity.entries.find(({ kind }) => kind === "comment"),
    "comment",
  );
};

const makeLastUpdate = async (id: string, at: Date) => {
  await db
    .update(issues)
    .set({
      lastUpdateAt: at,
    })
    .where(eq(issues.id, id));
};

const lastUpdateOf = async (id: string) => {
  const [issue] = await db.select().from(issues).where(eq(issues.id, id));

  return issue.lastUpdateAt;
};

const setIssueOwner = async (adminId: number, estateId: number, issueOwnerId: number) =>
  await callFateAs(adminId, {
    kind: "mutation",
    name: "team.updateSettings",
    input: { estateId, data: { issueOwnerId } },
    select: ["id"],
  });

const removeMember = async (adminId: number, estateId: number, userId: number) => {
  const member = assertFound(
    await db.query.estateMembers.findFirst({
      where: eq(estateMembers.userId, userId),
    }),
    "member",
  );

  return await callFateAs(adminId, {
    kind: "mutation",
    name: "team.deleteMembers",
    input: { estateId, memberIds: [member.id] },
    select: ["id"],
  });
};

describe("opening an issue", () => {
  it("numbers issues from 1 in each estate", async () => {
    const first = await seedEstate();
    const second = await seedEstate();

    expect(await open(first.council.id)).toMatchObject({ number: 1 });
    expect(await open(first.agent.id)).toMatchObject({ number: 2 });
    expect(await open(second.agent.id)).toMatchObject({ number: 1 });
  });

  it("gives it to the agent in the settings, and has whoever opened it follow", async () => {
    const { admin, agent, council, estateId } = await seedEstate();

    expect(await setIssueOwner(admin.id, estateId, agent.id)).toMatchObject({ ok: true });
    expect(await open(council.id)).toMatchObject({
      ownerId: agent.id,
      followers: [{ userId: council.id }],
      isUnread: false,
    });
    expect((await open(agent.id)).followers).toEqual([]);
  });

  it("accepts a council member as default owner and refuses another estate’s member", async () => {
    const { admin, council, estateId } = await seedEstate();
    const other = await seedEstate();

    expect(await setIssueOwner(admin.id, estateId, council.id)).toMatchObject({ ok: true });
    expect(refusalCodeOf(await setIssueOwner(admin.id, estateId, other.agent.id))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
    expect(await open(admin.id)).toMatchObject({ ownerId: council.id });
  });
});

describe("another estate's issue", () => {
  it("can't be read or changed", async () => {
    const { agent } = await seedEstate();
    const stranger = await seedEstate();
    const { id } = await open(agent.id);
    const { id: commentId } = await comment(agent.id, id, "Called them");
    const strangerId = stranger.admin.id;

    expect(
      await callFateAs(strangerId, { kind: "query", name: "issue", args: { id }, select: SELECT }),
    ).toMatchObject({ ok: true, data: null });

    for (const [name, input] of [
      ["update", { id, status: "DONE" }],
      ["follow", { id, isFollowing: true }],
      ["read", { id }],
      ["comment", { id, text: "Hello", fileIds: [] }],
      ["editComment", { commentId, text: "Hello" }],
      ["deleteComment", { commentId }],
      ["eraseComment", { commentId }],
      ["removeFile", { id, fileId: "file_none" }],
    ] as const) {
      expect(refusalCodeOf(await mutate(strangerId, name, input)), name).toBe(
        AppErrorCode.NOT_FOUND,
      );
    }
  });

  it("can't be given to someone outside it, nor take their files or categories", async () => {
    const { agent } = await seedEstate();
    const other = await seedEstate();
    const { id } = await open(agent.id);
    const file = await seedFile({ estateId: other.estateId });
    const category = assertFound(
      await db.query.categories.findFirst({
        where: (category) => eq(category.estateId, other.estateId),
      }),
      "category",
    );

    expect(refusalCodeOf(await mutate(agent.id, "update", { id, ownerId: other.agent.id }))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
    expect(
      refusalCodeOf(await mutate(agent.id, "update", { id, categoryIds: [category.id] })),
    ).toBe(AppErrorCode.NOT_FOUND);
    expect(
      refusalCodeOf(await mutate(agent.id, "comment", { id, text: "", fileIds: [file.id] })),
    ).toBe(AppErrorCode.NOT_FOUND);
  });
});

describe("what counts as an update", () => {
  it("is a comment or a new status, not a title, owner or due date", async () => {
    const { agent, council } = await seedEstate();
    const { id } = await open(council.id);
    const before = new Date("2026-01-01T00:00:00Z");

    await makeLastUpdate(id, before);
    await mutate(council.id, "update", {
      id,
      title: "Fix both gates",
      description: "North and south",
      ownerId: council.id,
      dueOn: "2026-02-01",
      status: "TODO",
    });
    expect(await lastUpdateOf(id)).toEqual(before);

    await mutate(council.id, "update", { id, status: "DOING" });
    expect((await lastUpdateOf(id)).getTime()).toBeGreaterThan(before.getTime());

    await makeLastUpdate(id, before);
    await comment(agent.id, id, "Called them");
    expect((await lastUpdateOf(id)).getTime()).toBeGreaterThan(before.getTime());
  });

  it("no longer counts a comment once it's deleted", async () => {
    const { agent } = await seedEstate();
    const { id } = await open(agent.id);
    const opened = await lastUpdateOf(id);
    const { id: commentId } = await comment(agent.id, id, "Called them");

    await mutate(agent.id, "deleteComment", { commentId });

    expect(await lastUpdateOf(id)).toEqual(opened);
    expect((await read(agent.id, id)).news).toBe("Agent Example opened it");
  });

  it("is unread to others until they open the issue", async () => {
    const { agent, council } = await seedEstate();
    const { id } = await open(council.id);

    await comment(council.id, id, "The hinge broke");
    expect(await read(council.id, id)).toMatchObject({ isUnread: false });
    expect(await read(agent.id, id)).toMatchObject({
      isUnread: true,
      news: "Council: The hinge broke",
    });
    expect(issueOf(await mutate(agent.id, "read", { id })).isUnread).toBe(false);
  });

  it("makes an issue unread to the person it's given to", async () => {
    const { agent, council } = await seedEstate();
    const { id } = await open(agent.id);

    await mutate(council.id, "read", { id });
    await mutate(agent.id, "update", { id, ownerId: council.id });

    expect((await read(council.id, id)).isUnread).toBe(true);
  });
});

describe("a deleted comment", () => {
  it("leaves a line, and only an admin can read what it said", async () => {
    const { admin, agent, council } = await seedEstate();
    const { id } = await open(agent.id);
    const { id: commentId } = await comment(agent.id, id, "Unit 5 owes money");

    await mutate(agent.id, "editComment", { commentId, text: "A unit owes money" });
    expect((await read(council.id, id)).news).toBe("Agent: A unit owes money");

    const readComment = async (userId: number) =>
      (await read(userId, id)).activity.entries.find((entry) => entry.id === commentId);

    expect(await readComment(council.id)).toMatchObject({
      text: "A unit owes money",
      earlierTexts: [],
      isEdited: true,
    });
    expect(await readComment(admin.id)).toMatchObject({ earlierTexts: ["Unit 5 owes money"] });

    await mutate(agent.id, "deleteComment", { commentId });

    // Not even whoever wrote it.
    for (const { id: userId } of [council, agent]) {
      expect(await readComment(userId)).toMatchObject({
        text: "",
        earlierTexts: [],
        deletedBy: "Agent Example",
      });
    }

    expect(await readComment(admin.id)).toMatchObject({ text: "A unit owes money" });
  });

  it("can be deleted by its author or an admin, edited only by its author, and erased only by an admin", async () => {
    const { admin, agent, council } = await seedEstate();
    const { id } = await open(agent.id);
    const { id: commentId } = await comment(agent.id, id, "Called them");

    for (const [userId, name] of [
      [council.id, "deleteComment"],
      [council.id, "editComment"],
      [admin.id, "editComment"],
      [agent.id, "eraseComment"],
    ] as const) {
      expect(refusalCodeOf(await mutate(userId, name, { commentId, text: "Changed" })), name).toBe(
        AppErrorCode.UNAUTHORIZED,
      );
    }

    expect(await mutate(admin.id, "deleteComment", { commentId })).toMatchObject({ ok: true });
  });

  it("is gone from the database once it's erased, every version of it", async () => {
    const { admin, agent } = await seedEstate();
    const { id } = await open(agent.id);
    const { id: commentId } = await comment(agent.id, id, "S1234567D owes money");

    await mutate(agent.id, "editComment", { commentId, text: "Someone owes money" });
    await mutate(admin.id, "eraseComment", { commentId });

    const texts = await db
      .select()
      .from(issueCommentTexts)
      .where(eq(issueCommentTexts.commentId, commentId));
    const reported = await db.select().from(events).where(eq(events.thingId, id));

    expect(texts.map(({ text }) => text)).toEqual(["", ""]);
    expect(JSON.stringify(reported)).not.toContain("S1234567D");
    expect((await read(admin.id, id)).activity.entries).toContainEqual(
      expect.objectContaining({ id: commentId, text: "", isErased: true }),
    );
  });
});

describe("an issue's files", () => {
  it("come with an update, and stay in Files when they're taken off", async () => {
    const { council, estateId } = await seedEstate();
    const { id } = await open(council.id);
    const file = await seedFile({ estateId });

    await comment(council.id, id, "", [file.id]);
    expect(await read(council.id, id)).toMatchObject({
      news: "Council: Added files",
      activity: { files: [{ id: file.id }] },
    });

    const after = issueOf(await mutate(council.id, "removeFile", { id, fileId: file.id }));

    expect(after.activity.files).toEqual([]);
    expect(await db.select().from(files).where(eq(files.id, file.id))).toHaveLength(1);
  });
});

describe("someone whose membership ended", () => {
  it("loses access, and their open issues go to whoever gets new ones", async () => {
    const { admin, agent, council, estateId } = await seedEstate();
    const next = await seedTeamMember({ estateId, role: EstateMemberRole.AGENT });
    const isOpen = await open(council.id);
    const isDone = await open(council.id);

    for (const { id } of [isOpen, isDone]) {
      await mutate(council.id, "update", { id, ownerId: agent.id });
    }

    await mutate(agent.id, "update", { id: isDone.id, status: "DONE" });
    await setIssueOwner(admin.id, estateId, next.id);
    expect(await removeMember(admin.id, estateId, agent.id)).toMatchObject({ ok: true });

    expect(await read(council.id, isOpen.id)).toMatchObject({ ownerId: next.id });
    expect(await read(council.id, isDone.id)).toMatchObject({ ownerId: agent.id });
    expect(refusalCodeOf(await mutate(agent.id, "create", { title: "Hello" }))).toBe(
      "ACCOUNT_DISABLED",
    );
    expect(
      refusalCodeOf(await mutate(council.id, "update", { id: isOpen.id, ownerId: agent.id })),
    ).toBe(AppErrorCode.INVALID_REQUEST);

    // Open again, it needs someone who's still here.
    expect(
      issueOf(await mutate(council.id, "update", { id: isDone.id, status: "TODO" })).ownerId,
    ).toBe(next.id);
  });

  it("gets no more new issues, though the settings still name them", async () => {
    const { admin, agent, council, estateId } = await seedEstate();

    await setIssueOwner(admin.id, estateId, agent.id);
    await removeMember(admin.id, estateId, agent.id);

    const [settings] = await db
      .select({
        issueOwnerId: estateGlobalSettings.issueOwnerId,
      })
      .from(estateGlobalSettings)
      .innerJoin(estates, eq(estates.estateGlobalSettingsId, estateGlobalSettings.id))
      .where(eq(estates.id, estateId));

    expect(settings.issueOwnerId).toBe(agent.id);
    expect((await open(council.id)).ownerId).toBe(admin.id);
  });
});

const readFeed = async (userId: number) => {
  const membership = assertFound(await getActiveMembership(userId), "membership");

  return await findPosts({ ...membership, userId }, { take: 20 });
};

describe("issues in the feed", () => {
  it("quotes an update as it reads now, and not once it's deleted", async () => {
    const { agent } = await seedEstate();
    const { id, number } = await open(agent.id);
    const { id: commentId } = await comment(agent.id, id, "Called tem");

    await mutate(agent.id, "editComment", { commentId, text: "Called them" });
    expect(await readFeed(agent.id)).toMatchObject([
      {
        events: [
          {
            kind: "issues.opened",
            title: "Fix the gate",
            href: `/issues?issue=${number}`,
          },
          { kind: "issues.commented" },
        ],
        comments: [{ id: commentId, text: "Called them" }],
      },
    ]);

    await mutate(agent.id, "deleteComment", { commentId });
    expect(await readFeed(agent.id)).toMatchObject([{ comments: [] }]);
  });

  it("leaves out that one has gone quiet, which is kept once a week until someone updates it", async () => {
    const { agent } = await seedEstate();
    const { id } = await open(agent.id);
    const now = new Date("2027-03-10T00:07:00Z");
    const before = await readFeed(agent.id);
    const countQuiet = async () =>
      await db.$count(events, and(eq(events.thingId, id), eq(events.kind, "issues.quiet")));

    await makeLastUpdate(id, new Date(now.getTime() - 6 * DAY));
    await reportQuietIssues(now);
    expect(await countQuiet()).toBe(0);

    await reportQuietIssues(new Date(now.getTime() + DAY));
    await reportQuietIssues(new Date(now.getTime() + 2 * DAY));
    expect(await countQuiet()).toBe(1);

    await reportQuietIssues(new Date(now.getTime() + 8 * DAY));
    expect(await countQuiet()).toBe(2);
    expect(await readFeed(agent.id)).toEqual(before);

    await mutate(agent.id, "update", { id, status: "DONE" });
    await reportQuietIssues(new Date(now.getTime() + 30 * DAY));
    expect(await countQuiet()).toBe(2);
  });
});

/** The numbers of the issues that say this one's. */
const mentionsOf = async (userId: number, id: string) =>
  (await read(userId, id)).activity.mentionedIn.map(({ number }) => number);

describe("an issue that names another by its number", () => {
  it("is listed there for as long as its words say so", async () => {
    const { admin, council } = await seedEstate();
    const gate = await open(admin.id);
    const pump = await open(admin.id, "Fix the pump");
    const updates = issueOf(
      await mutate(council.id, "create", { title: "Updates", description: "Mostly #1" }),
    );

    expect(await mentionsOf(admin.id, gate.id)).toEqual([3]);

    await mutate(council.id, "update", { id: updates.id, description: "Mostly #2, and #3" });
    expect(await mentionsOf(admin.id, gate.id)).toEqual([]);
    expect(await mentionsOf(admin.id, pump.id)).toEqual([3]);
    expect(await mentionsOf(admin.id, updates.id)).toEqual([]);

    const { id: commentId } = await comment(council.id, updates.id, "#1 is done, and #1 is shut");

    expect(await mentionsOf(admin.id, gate.id)).toEqual([3]);

    await mutate(council.id, "editComment", { commentId, text: "The gate is done" });
    expect(await mentionsOf(admin.id, gate.id)).toEqual([]);

    await mutate(council.id, "editComment", { commentId, text: "#1 is done" });
    await mutate(council.id, "deleteComment", { commentId });
    expect(await mentionsOf(admin.id, gate.id)).toEqual([]);

    const { id: erasedId } = await comment(council.id, updates.id, "See #1");

    await mutate(admin.id, "eraseComment", { commentId: erasedId });
    expect(await mentionsOf(admin.id, gate.id)).toEqual([]);
  });

  it("is no update of the other one", async () => {
    const { admin, council } = await seedEstate();
    const gate = await open(admin.id);
    const updates = await open(council.id, "Updates");
    const before = await lastUpdateOf(gate.id);

    await comment(council.id, updates.id, "We looked at #1");

    expect(await lastUpdateOf(gate.id)).toEqual(before);
    expect(await read(admin.id, gate.id)).toMatchObject({
      isUnread: false,
      news: "Admin Example opened it",
    });
    expect((await read(admin.id, gate.id)).activity.entries).toHaveLength(1);
  });

  it("means the one of its own estate", async () => {
    const { admin } = await seedEstate();
    const gate = await open(admin.id);
    const { admin: other } = await seedEstate();

    await open(other.id);
    await comment(other.id, (await open(other.id, "Updates")).id, "See #1");

    expect(
      await db.select().from(issueReferences).where(eq(issueReferences.mentionedId, gate.id)),
    ).toEqual([]);
  });
});
