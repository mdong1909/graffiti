import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { estateMembers } from "../../../db/schema/index";
import { seedTeamMember, seedTeamMembers } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import {
  getActiveMembership,
  getActiveTeam,
  getTeamSession,
  hasActivePermission,
} from "./get-active-team";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const changeMembership = async (
  estateId: number,
  userId: number,
  values: Partial<typeof estateMembers.$inferInsert>,
) => {
  await db
    .update(estateMembers)
    .set(values)
    .where(and(eq(estateMembers.estateId, estateId), eq(estateMembers.userId, userId)));
};

/** Adds an existing user to a second team. */
const joinTeam = async (estateId: number, userId: number, createdAt: Date) => {
  const placeholder = await seedTeamMember({ estateId, role: EstateMemberRole.COUNCIL });

  await changeMembership(estateId, placeholder.id, { userId, createdAt });
};

describe("getActiveMembership", () => {
  it("answers with the team and role of each kind of member", async () => {
    const { team } = await seedUser();
    const kinds = [
      { role: EstateMemberRole.AGENT, isAdmin: true },
      { role: EstateMemberRole.AGENT, isAdmin: false },
      { role: EstateMemberRole.COUNCIL, isAdmin: true },
      { role: EstateMemberRole.COUNCIL, isAdmin: false },
    ];
    const members = await seedTeamMembers({
      estateId: team.id,
      members: kinds,
    });

    expect(await Promise.all(members.map(({ id }) => getActiveMembership(id)))).toEqual(
      kinds.map((kind) => ({ estateId: team.id, vendorId: null, ...kind })),
    );
  });

  it("answers null for someone who never had a membership, or no longer has one", async () => {
    const { team } = await seedUser();
    const former = await seedTeamMember({ estateId: team.id });

    await changeMembership(team.id, former.id, { endedAt: new Date() });

    expect(await getActiveMembership(former.id)).toBeNull();
    expect(await getActiveMembership(999_999)).toBeNull();
  });

  it("picks the membership that started first, and moves on once it ends", async () => {
    const { user, team: first } = await seedUser();
    const { team: second } = await seedUser();

    await changeMembership(first.id, user.id, { createdAt: new Date("2026-02-01") });
    await joinTeam(second.id, user.id, new Date("2026-03-01"));

    expect(await getActiveMembership(user.id)).toMatchObject({ estateId: first.id });
    expect(await getActiveTeam(user.id)).toMatchObject({ id: first.id });

    await changeMembership(first.id, user.id, { endedAt: new Date() });

    expect(await getActiveMembership(user.id)).toEqual({
      estateId: second.id,
      role: EstateMemberRole.COUNCIL,
      isAdmin: false,
      vendorId: null,
    });
    expect(await getActiveTeam(user.id)).toMatchObject({ id: second.id });
  });
});

describe("getTeamSession", () => {
  it("holds the person's own role, and null once their membership ended", async () => {
    const { team } = await seedUser();
    const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });

    expect(await getTeamSession(agent.id)).toMatchObject({
      id: team.id,
      name: team.name,
      access: { role: EstateMemberRole.AGENT, isAdmin: false },
      hasMap: false,
    });

    await changeMembership(team.id, agent.id, { endedAt: new Date() });

    expect(await getTeamSession(agent.id)).toBeNull();
  });
});

describe("hasActivePermission", () => {
  it("follows what the person is now", async () => {
    const { team } = await seedUser();
    const admin = await seedTeamMember({ estateId: team.id, isAdmin: true });

    expect(await hasActivePermission(admin.id, "estate.manage")).toBe(true);

    await changeMembership(team.id, admin.id, { isAdmin: false });
    expect(await hasActivePermission(admin.id, "estate.manage")).toBe(false);
    expect(await hasActivePermission(admin.id, "esignature.send")).toBe(true);

    await changeMembership(team.id, admin.id, { endedAt: new Date() });
    expect(await hasActivePermission(admin.id, "esignature.send")).toBe(false);
  });
});
