import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import {
  envelopes,
  recipients,
  siteSettings,
  teamMembers,
  teams,
  users,
} from "../../../../db/schema/index";
import { seedPendingDocument } from "../../../../db/seed/documents";
import { seedNonAdmin } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs } from "../call-fate-as";
import { adminMutations } from "./mutations";
import adminTypes from "./types";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const seedTarget = async () => {
  const { user, team } = await seedNonAdmin();
  const document = await seedPendingDocument(user, team.id, ["recipient@test.graffiti.test"]);
  const member = assertFound(
    await db.query.teamMembers.findFirst({
      where: and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, user.id)),
    }),
    "team member",
  );

  return {
    user,
    team,
    member,
    document,
    recipient: document.recipients[0],
  };
};

type Target = Awaited<ReturnType<typeof seedTarget>>;

const adminQueries = ({ user, team, document }: Target) => [
  { name: "adminDocuments", args: { query: document.id }, select: ["count"] },
  { name: "adminUnsealedDocuments", args: {}, select: ["count"] },
  {
    name: "adminDocumentAuditLogs",
    args: { envelopeId: document.id },
    select: ["count", "auditLogs.auditLog"],
  },
  { name: "adminTeams", args: { page: 1, perPage: 10 }, select: ["count", "teams.name"] },
  { name: "adminTeam", args: { id: team.id }, select: ["name"] },
  { name: "adminTeamStats", args: { page: 1, perPage: 10 }, select: ["count", "stats.name"] },
  { name: "adminUser", args: { id: user.id }, select: ["id", "email"] },
  { name: "adminUsers", args: { page: 1 }, select: ["count", "users.email"] },
  { name: "adminUserTeams", args: { userId: user.id }, select: ["count", "teams.name"] },
];

const adminChanges = ({ user, team, member, document, recipient }: Target) => [
  { name: "adminDocument.reseal", input: { id: document.id } },
  { name: "adminDocument.delete", input: { id: document.id, reason: "Taken over" } },
  { name: "adminRecipient.update", input: { id: recipient.id, name: "Taken over" } },
  { name: "adminRecipient.delete", input: { id: recipient.id, reason: "Taken over" } },
  { name: "adminTeam.update", input: { teamId: team.id, data: { name: "Taken over" } } },
  { name: "adminTeam.resetMonthlyStat", input: { teamId: team.id, counter: "document" } },
  { name: "adminTeamMember.promoteToOwner", input: { teamId: team.id, userId: user.id } },
  {
    name: "adminTeamMember.updateRole",
    input: { teamId: team.id, userId: user.id, role: "COUNCIL" },
  },
  { name: "adminTeamMember.delete", input: { teamId: team.id, memberId: member.id } },
  { name: "adminUser.update", input: { id: user.id, name: "Taken over" } },
  { name: "adminUser.enable", input: { id: user.id } },
  { name: "adminUser.disable", input: { id: user.id } },
  { name: "adminUser.resetTwoFactor", input: { userId: user.id } },
  {
    name: "siteSetting.update",
    input: {
      id: "site.banner",
      enabled: true,
      data: { content: "Taken over", bgColor: "#000000", textColor: "#FFFFFF" },
    },
  },
];

const readTarget = async ({ user, team, member, document, recipient }: Target) => ({
  user: await db.query.users.findFirst({
    where: eq(users.id, user.id),
  }),
  team: await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  }),
  member: await db.query.teamMembers.findFirst({
    where: eq(teamMembers.id, member.id),
  }),
  document: await db.query.envelopes.findFirst({
    where: eq(envelopes.id, document.id),
  }),
  recipient: await db.query.recipients.findFirst({
    where: eq(recipients.id, recipient.id),
  }),
  siteSettings: await db.select().from(siteSettings),
  userCount: await db.$count(users),
  teamCount: await db.$count(teams),
});

/** The operations that were not refused as `UNAUTHORIZED`. */
const findAllowed = async (userId: number | null, target: Target) => {
  const allowed: Array<string> = [];

  for (const operation of [
    ...adminQueries(target).map((query) => ({ kind: "query" as const, ...query })),
    ...adminChanges(target).map((change) => ({
      kind: "mutation" as const,
      ...change,
      select: ["id"],
    })),
  ]) {
    const result = await callFateAs(userId, operation);

    if (result.ok || result.error.code !== "UNAUTHORIZED") {
      allowed.push(operation.name);
    }
  }

  return allowed;
};

describe("admin access through fate", () => {
  it("covers every admin root and mutation here", async () => {
    const target = await seedTarget();
    const roots = adminTypes.flatMap(({ root }) => (root ? [root.name] : []));

    expect(adminQueries(target).map(({ name }) => name)).toEqual(expect.arrayContaining(roots));
    expect(adminChanges(target).map(({ name }) => name)).toEqual(
      expect.arrayContaining(Object.keys(adminMutations)),
    );
  });

  it("refuses a signed-out caller everywhere and changes nothing", async () => {
    const target = await seedTarget();
    const before = await readTarget(target);

    expect(await findAllowed(null, target)).toEqual([]);
    expect(await readTarget(target)).toEqual(before);
  });

  it("refuses a non-admin everywhere and changes nothing", async () => {
    const target = await seedTarget();
    const { user: nonAdmin } = await seedNonAdmin();
    const before = await readTarget(target);

    expect(await findAllowed(nonAdmin.id, target)).toEqual([]);
    expect(await readTarget(target)).toEqual(before);
  });

  it("refuses a non-admin on their own team, account and document", async () => {
    const target = await seedTarget();
    const before = await readTarget(target);

    expect(await findAllowed(target.user.id, target)).toEqual([]);
    expect(await readTarget(target)).toEqual(before);
  });

  it("lets an admin read every root", async () => {
    const target = await seedTarget();
    const { user: admin } = await seedUser();

    for (const query of adminQueries(target)) {
      expect(await callFateAs(admin.id, { kind: "query", ...query }), query.name).toMatchObject({
        ok: true,
        data: expect.anything(),
      });
    }
  });
});
