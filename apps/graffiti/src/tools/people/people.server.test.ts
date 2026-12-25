import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { teamMembers, users } from "../../../db/schema/index";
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
  openIssues: z.array(z.object({ title: z.string(), isOverdue: z.boolean() })),
  events: z.object({
    items: z.array(z.object({ node: z.object({ title: z.string(), sentence: z.string() }) })),
    pagination: z.object({ hasNext: z.boolean() }),
  }),
});

const ZPeople = z.object({
  people: z.object({ items: z.array(z.object({ node: z.object({ name: z.string() }) })) }),
});

const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Ada Admin" });
  const agent = await seedTeamMember({ teamId: team.id, name: "Bo Agent" });
  const council = await seedTeamMember({
    teamId: team.id,
    name: "Cy Council",
    role: TeamMemberRole.COUNCIL,
  });

  return { admin, agent, council };
};

const readPerson = async (viewerId: number, id: number | string, first = 20) => {
  const result = await callFateAs(viewerId, {
    kind: "query",
    name: "person",
    args: { id: String(id) },
    select: ["name", "whatsappNumber", "openIssues", "events.title", "events.sentence"],
    selectionArgs: { events: { first } },
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  return result.data === null ? null : ZPerson.parse(result.data);
};

const readNames = async (viewerId: number) => {
  const result = await callFateAs(viewerId, {
    kind: "query",
    name: "people",
    select: ["people.name"],
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  return ZPeople.parse(result.data).people.items.map(({ node }) => node.name);
};

const mutateIssue = async (userId: number, verb: string, input: object) => {
  const result = await callFateAs(userId, {
    kind: "mutation",
    name: `issue.${verb}`,
    input,
    select: ["id"],
  });

  if (!result.ok) {
    throw new Error(result.error.code);
  }

  return z.object({ id: z.string() }).parse(result.data).id;
};

const endMembership = async (userId: number) =>
  await db
    .update(teamMembers)
    .set({
      endedAt: new Date(),
    })
    .where(eq(teamMembers.userId, userId));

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

  it("shows only their own unfinished issues and what they did", async () => {
    const { admin, agent, council } = await seedEstate();

    for (const { title, ownerId, dueOn, isDone } of [
      { title: "No date", ownerId: agent.id, dueOn: null, isDone: false },
      { title: "Late", ownerId: agent.id, dueOn: "2020-01-02", isDone: false },
      { title: "Finished", ownerId: agent.id, dueOn: null, isDone: true },
      { title: "Someone else's", ownerId: admin.id, dueOn: null, isDone: false },
    ]) {
      const id = await mutateIssue(admin.id, "create", { title });

      await mutateIssue(admin.id, "update", {
        id,
        ownerId,
        dueOn,
        ...(isDone && { status: "DONE" }),
      });
    }

    await mutateIssue(agent.id, "create", { title: "Opened by Bo" });

    const person = await readPerson(council.id, agent.id);

    expect(person?.openIssues.filter(({ title }) => title !== "Opened by Bo")).toEqual([
      { title: "Late", isOverdue: true },
      { title: "No date", isOverdue: false },
    ]);
    expect(person?.events.items.map(({ node }) => node.title)).toEqual(["Opened by Bo"]);

    const firstPage = await readPerson(council.id, admin.id, 1);

    expect(firstPage?.events.items).toHaveLength(1);
    expect(firstPage?.events.pagination.hasNext).toBe(true);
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
