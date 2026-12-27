import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopes, estateMembers, users } from "../../../../db/schema/index";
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
    await db.query.estateMembers.findFirst({
      where: and(eq(estateMembers.estateId, team.id), eq(estateMembers.userId, user.id)),
    }),
    "team member",
  );

  return {
    user,
    member,
    document,
  };
};

type Target = Awaited<ReturnType<typeof seedTarget>>;

const adminQueries = ({ user }: Target) => [
  { name: "adminUser", args: { id: user.id }, select: ["id", "email"] },
  { name: "adminUsers", args: { page: 1 }, select: ["count", "users.email"] },
];

const adminChanges = ({ user }: Target) => [
  { name: "adminUser.update", input: { id: user.id, name: "Taken over" } },
  { name: "adminUser.requestEmailChange", input: { id: user.id, email: "change@example.com" } },
  { name: "adminUser.enable", input: { id: user.id } },
  { name: "adminUser.disable", input: { id: user.id } },
  { name: "adminUser.resetTwoFactor", input: { userId: user.id } },
];

const readTarget = async ({ user, member, document }: Target) => ({
  user: await db.query.users.findFirst({
    where: eq(users.id, user.id),
  }),
  member: await db.query.estateMembers.findFirst({
    where: eq(estateMembers.id, member.id),
  }),
  document: await db.query.envelopes.findFirst({
    where: eq(envelopes.id, document.id),
  }),
  userCount: await db.$count(users),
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

  it("refuses a non-admin on their own account", async () => {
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
