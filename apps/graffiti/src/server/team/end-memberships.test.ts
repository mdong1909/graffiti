import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { recipients, estateMembers, estates, users } from "../../../db/schema/index";
import { seedCompletedDocument } from "../../../db/seed/documents";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { callAuth, cookieOf, sessionEmailOf } from "../auth/call-auth";
import { callFateAs, refusalCodeOf } from "../fate/call-fate-as";
import { runJobsInProcess } from "../jobs/run-jobs-in-process";
import { landOnPageAs } from "../open-page-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const mutate = async (userId: number, name: string, input: unknown) =>
  await callFateAs(userId, {
    kind: "mutation",
    name,
    input,
    select: ["id"],
  });

const findMember = async (userId: number) =>
  assertFound(
    await db.query.estateMembers.findFirst({
      where: eq(estateMembers.userId, userId),
    }),
    "team member",
  );

const remove = async (actorId: number, userId: number) => {
  const { id, estateId } = await findMember(userId);

  return await mutate(actorId, "team.deleteMembers", { estateId, memberIds: [id] });
};

const findUser = async (userId: number) =>
  await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

const signIn = async (email: string) =>
  cookieOf(await callAuth("/sign-in/email", { body: { email, password: "password" } }));

describe("ending a membership", () => {
  it("closes the person's sessions, and keeps their name and what they had finished", async () => {
    const { user: owner, team } = await seedUser();
    const member = await seedTeamMember({ estateId: team.id });
    const completed = await seedCompletedDocument(member, team.id, [seedTestEmail()]);
    const cookie = await signIn(member.email);

    expect(await sessionEmailOf(cookie)).toBe(member.email);
    expect(await remove(owner.id, member.id)).toMatchObject({ ok: true });

    expect(await sessionEmailOf(cookie)).toBeNull();
    expect(await findUser(member.id)).toMatchObject({
      name: member.name,
      email: member.email,
      banned: true,
    });

    const { token } = assertFound(
      await db.query.recipients.findFirst({
        where: eq(recipients.envelopeId, completed.id),
      }),
      "recipient",
    );

    // The signer's own link to the finished document still leads to it.
    expect(await landOnPageAs(null, `/sign/${token}`)).toEqual({
      status: 200,
      path: `/sign/${token}/complete`,
    });
  });

  it("is undone by switching the account on again, with the role it had", async () => {
    const { user: owner, team } = await seedUser();
    const member = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });

    await mutate(owner.id, "adminUser.disable", { id: member.id });
    expect((await findMember(member.id)).endedAt).toBeInstanceOf(Date);
    expect(await sessionEmailOf(await signIn(member.email))).toBeNull();

    expect(await mutate(owner.id, "adminUser.enable", { id: member.id })).toMatchObject({
      ok: true,
    });
    expect(await findMember(member.id)).toMatchObject({
      role: EstateMemberRole.AGENT,
      endedAt: null,
    });
    expect(await sessionEmailOf(await signIn(member.email))).toBe(member.email);
  });

  it("is refused to an agent, and to an admin for their own", async () => {
    const { team } = await seedUser();
    const admin = await seedTeamMember({ estateId: team.id, isAdmin: true });
    const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });

    for (const [actor, target] of [
      [agent, admin],
      [agent, agent],
      [admin, admin],
    ]) {
      expect(refusalCodeOf(await remove(actor.id, target.id))).toBe("UNAUTHORIZED");
      expect((await findMember(target.id)).endedAt).toBeNull();
    }
  });
});

describe("the estate's owner", () => {
  it("can't be removed or switched off by another admin", async () => {
    const { user: owner, team } = await seedUser();
    const admin = await seedTeamMember({ estateId: team.id, isAdmin: true });

    expect(refusalCodeOf(await mutate(admin.id, "adminUser.disable", { id: owner.id }))).toBe(
      "INVALID_REQUEST",
    );
    expect(refusalCodeOf(await remove(admin.id, owner.id))).toBe("UNAUTHORIZED");
    expect(await findUser(owner.id)).toMatchObject({ banned: false });
    expect((await findMember(owner.id)).endedAt).toBeNull();
  });

  it("can't be deleted from the database, so the estate can't go with a person", async () => {
    const { user: owner, team } = await seedUser();

    await expect(db.delete(users).where(eq(users.id, owner.id))).rejects.toThrow();
    expect(
      await db.query.estates.findFirst({
        where: eq(estates.id, team.id),
      }),
    ).toBeDefined();
  });
});
