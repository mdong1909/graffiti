import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { events, issueComments, issues, estateMembers, users } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { openPageAs } from "../../server/open-page-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess();
});

afterAll(async () => {
  await testDb.dispose();
});

const ZPerson = z.object({
  name: z.string(),
  whatsappNumber: z.string().nullable(),
  activity: z.object({
    end: z.string(),
    days: z.array(z.object({ date: z.string(), source: z.string(), count: z.number() })),
  }),
  events: z.object({
    items: z.array(
      z.object({
        node: z.object({ title: z.string(), sentence: z.string(), detail: z.string().nullable() }),
      }),
    ),
    pagination: z.object({ hasNext: z.boolean(), nextCursor: z.string().optional() }),
  }),
});

const ZListedPerson = z.object({
  name: z.string(),
  lastEvent: z.object({ title: z.string() }).nullable(),
});

const ZPeople = z.object({
  people: z.object({ items: z.array(z.object({ node: ZListedPerson })) }),
});

const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Ada Admin" });
  const agent = await seedTeamMember({ estateId: team.id, name: "Bo Agent" });
  const council = await seedTeamMember({
    estateId: team.id,
    name: "Cy Council",
    role: EstateMemberRole.COUNCIL,
  });

  return { admin, agent, council };
};

const readPerson = async (
  viewerId: number,
  id: number | string,
  page: { first: number; after?: string } = { first: 20 },
) => {
  const result = await callFateAs(viewerId, {
    kind: "query",
    name: "person",
    args: { id: String(id) },
    select: [
      "name",
      "whatsappNumber",
      "activity",
      "events.title",
      "events.sentence",
      "events.detail",
    ],
    selectionArgs: { events: page },
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  return result.data === null ? null : ZPerson.parse(result.data);
};

const readPeople = async (viewerId: number) => {
  const result = await callFateAs(viewerId, {
    kind: "query",
    name: "people",
    select: ["people.name", "people.lastEvent"],
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  return ZPeople.parse(result.data).people.items.map(({ node }) => node);
};

const readNames = async (viewerId: number) => (await readPeople(viewerId)).map(({ name }) => name);

const openIssue = async (userId: number, title: string) => {
  const result = await callFateAs(userId, {
    kind: "mutation",
    name: "issue.create",
    input: { title },
    select: ["id"],
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }
};

const changeIssue = async (userId: number, name: string, input: object) => {
  const result = await callFateAs(userId, {
    kind: "mutation",
    name,
    input,
    select: ["id"],
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }
};

const DAY = 86_400_000;

const toDate = (at: number) => new Date(at).toISOString().slice(0, 10);

/** Something the person did, again at another time. Events can't be changed once they're recorded. */
const copyEventTo = async (actorId: number, createdAt: Date) => {
  const event = await db.query.events.findFirst({ where: eq(events.actorId, actorId) });

  if (!event) {
    throw new Error("They haven't done anything");
  }

  const { id: _, ...copied } = event;

  await db.insert(events).values({
    ...copied,
    createdAt,
  });
};

const endMembership = async (userId: number) =>
  await db
    .update(estateMembers)
    .set({
      endedAt: new Date(),
    })
    .where(eq(estateMembers.userId, userId));

describe("people", () => {
  it("are only the viewer's own estate's, without those who left", async () => {
    const { admin, agent, council } = await seedEstate();
    const { user: stranger } = await seedUser({ name: "Zed Stranger" });

    expect(await readNames(council.id)).toEqual(["Ada Admin", "Bo Agent", "Cy Council"]);
    expect(await readPerson(council.id, stranger.id)).toBeNull();
    expect(await readPerson(stranger.id, agent.id)).toBeNull();

    await endMembership(agent.id);

    expect(await readNames(admin.id)).toEqual(["Ada Admin", "Cy Council"]);
    expect(await readPerson(admin.id, agent.id)).toBeNull();
  });

  it("come with the latest thing each did", async () => {
    const { admin, agent, council } = await seedEstate();

    await openIssue(agent.id, "Earlier");
    await openIssue(agent.id, "Latest");
    await openIssue(admin.id, "By Ada");

    expect(
      (await readPeople(council.id)).map(({ name, lastEvent }) => [name, lastEvent?.title]),
    ).toEqual([
      ["Ada Admin", "By Ada"],
      ["Bo Agent", "Latest"],
      ["Cy Council", undefined],
    ]);
  });
});

describe("a person", () => {
  it("shows a WhatsApp number only to its owner and the admins", async () => {
    const { admin, agent, council } = await seedEstate();

    await db
      .update(users)
      .set({
        whatsappNumber: "+6500000001",
      })
      .where(eq(users.id, agent.id));

    expect((await readPerson(agent.id, agent.id))?.whatsappNumber).toBe("+6500000001");
    expect((await readPerson(admin.id, agent.id))?.whatsappNumber).toBe("+6500000001");
    expect((await readPerson(council.id, agent.id))?.whatsappNumber).toBeNull();
  });

  it("has everything they did and nothing anyone else did, a page at a time", async () => {
    const { admin, agent, council } = await seedEstate();

    await openIssue(agent.id, "First by Bo");
    await openIssue(admin.id, "By Ada");
    await openIssue(agent.id, "Second by Bo");

    const person = await readPerson(council.id, agent.id);

    expect(person?.events.items.map(({ node }) => node.title)).toEqual([
      "Second by Bo",
      "First by Bo",
    ]);

    const firstPage = await readPerson(council.id, agent.id, { first: 1 });

    expect(firstPage?.events.items).toHaveLength(1);
    expect(firstPage?.events.pagination.hasNext).toBe(true);

    const secondPage = await readPerson(council.id, agent.id, {
      first: 1,
      after: firstPage?.events.pagination.nextCursor,
    });

    expect(secondPage?.events.items.map(({ node }) => node.title)).toEqual(["First by Bo"]);
  });

  it("quotes a comment as it reads now, and not once it's deleted", async () => {
    const { agent, council } = await seedEstate();
    const readQuotes = async () =>
      (await readPerson(council.id, agent.id))?.events.items.map(({ node }) => node.detail);

    await openIssue(agent.id, "Leaking roof");

    const issue = await db.query.issues.findFirst({
      where: eq(issues.title, "Leaking roof"),
    });
    const id = issue?.id;

    await changeIssue(agent.id, "issue.comment", { id, text: "Frist draft", fileIds: [] });

    const comment = await db.query.issueComments.findFirst({
      where: eq(issueComments.issueId, String(id)),
    });
    const commentId = comment?.id;

    await changeIssue(agent.id, "issue.editComment", { commentId, text: "First draft" });

    expect(await readQuotes()).toEqual(["First draft", null]);

    await changeIssue(agent.id, "issue.deleteComment", { commentId });

    expect(await readQuotes()).toEqual([null, null]);
  });
});

describe("a person's year", () => {
  it("counts only what they did, by day and tool, and nothing older", async () => {
    const { admin, agent, council } = await seedEstate();

    await openIssue(agent.id, "First by Bo");
    await openIssue(agent.id, "Second by Bo");
    await openIssue(admin.id, "By Ada");
    await copyEventTo(agent.id, new Date(Date.now() - 500 * DAY));

    const activity = (await readPerson(council.id, agent.id))?.activity;

    expect(activity?.days).toEqual([{ date: activity?.end, source: "issues", count: 2 }]);
  });

  it("puts each thing on its day in the estate's time zone", async () => {
    const { agent, council } = await seedEstate();

    await openIssue(agent.id, "Today");
    // 18:00 in UTC is already the next day in Singapore, the default.
    await copyEventTo(agent.id, new Date(`${toDate(Date.now() - 30 * DAY)}T18:00:00Z`));

    expect((await readPerson(council.id, agent.id))?.activity.days[0]?.date).toBe(
      toDate(Date.now() - 29 * DAY),
    );
  });
});

describe("a person's page", () => {
  it("isn't found for a stranger or an id that can't be one", async () => {
    const { council, agent } = await seedEstate();
    const { user: stranger } = await seedUser();

    expect((await openPageAs(council.id, `/people/${agent.id}`)).status).toBe(200);

    for (const id of [String(stranger.id), "abc", "0", "-1", "99999999999"]) {
      expect((await openPageAs(council.id, `/people/${id}`)).status, id).toBe(404);
      expect(await readPerson(council.id, id), id).toBeNull();
    }
  });
});
