import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { teamMembers } from "../../../../db/schema/index";
import { seedInvite, seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { runJobsInProcess } from "../../jobs/run-jobs-in-process";
import { callFateAs, refusalCodeOf } from "../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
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

const memberIdOf = async (userId: number, teamId: number) =>
  assertFound(
    await db.query.teamMembers.findFirst({
      where: and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, teamId)),
    }),
    "team member",
  ).id;

/** The row stays when a membership ends, so look at `endedAt` to see whether it did. */
const findMember = async (id: string) =>
  assertFound(
    await db.query.teamMembers.findFirst({
      where: eq(teamMembers.id, id),
    }),
    "team member",
  );

const seedTeamOfEachRole = async () => {
  const { user: owner, team } = await seedUser();

  return {
    team,
    owner,
    admin: await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN }),
    manager: await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MANAGER }),
    member: await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER }),
  };
};

describe("team.deleteMembers", () => {
  it("refuses to remove the owner or someone with a higher role", async () => {
    const { startedJobs } = runJobsInProcess();
    const { team, owner, admin, manager } = await seedTeamOfEachRole();

    for (const [caller, target] of [
      [manager, admin],
      [manager, owner],
      [admin, owner],
    ]) {
      const memberId = await memberIdOf(target.id, team.id);
      const result = await mutate(caller.id, "team.deleteMembers", {
        teamId: team.id,
        memberIds: [memberId],
      });

      expect(refusalCodeOf(result)).toBe("UNAUTHORIZED");
      expect((await findMember(memberId)).endedAt).toBeNull();
    }

    expect(startedJobs).toEqual([]);
  });

  it("lets a manager remove a regular member", async () => {
    runJobsInProcess();
    const { team, manager, member } = await seedTeamOfEachRole();
    const memberId = await memberIdOf(member.id, team.id);

    expect(
      await mutate(manager.id, "team.deleteMembers", { teamId: team.id, memberIds: [memberId] }),
    ).toMatchObject({ ok: true });
    expect((await findMember(memberId)).endedAt).toBeInstanceOf(Date);
  });

  it("doesn't reach a member of another team through a team the caller manages", async () => {
    runJobsInProcess();
    const { team, owner } = await seedTeamOfEachRole();
    const other = await seedTeamOfEachRole();
    const memberId = await memberIdOf(other.member.id, other.team.id);

    await mutate(owner.id, "team.deleteMembers", { teamId: team.id, memberIds: [memberId] });

    expect((await findMember(memberId)).endedAt).toBeNull();
  });
});

describe("team.updateMember", () => {
  it("refuses a manager who promotes a member above themselves", async () => {
    const { team, manager, member } = await seedTeamOfEachRole();
    const memberId = await memberIdOf(member.id, team.id);

    const result = await mutate(manager.id, "team.updateMember", {
      teamId: team.id,
      memberId,
      data: {
        role: TeamMemberRole.ADMIN,
      },
    });

    expect(refusalCodeOf(result)).toBe("UNAUTHORIZED");
    expect((await findMember(memberId)).role).toBe(TeamMemberRole.MEMBER);
  });
});

describe("team.resendInvite", () => {
  it("lets a manager resend a member's invite but not an admin's", async () => {
    const { emailsTo } = runJobsInProcess();
    const { team, manager } = await seedTeamOfEachRole();

    const resend = async (email: string, role: TeamMemberRole) => {
      const { id: invitationId } = await seedInvite({ email, teamId: team.id, role });

      return await mutate(manager.id, "team.resendInvite", { teamId: team.id, invitationId });
    };

    expect((await resend("new-admin@test.graffiti.test", TeamMemberRole.ADMIN)).ok).toBe(false);
    expect(emailsTo("new-admin@test.graffiti.test")).toEqual([]);

    expect(await resend("new-member@test.graffiti.test", TeamMemberRole.MEMBER)).toMatchObject({
      ok: true,
    });
    expect(emailsTo("new-member@test.graffiti.test")).toHaveLength(1);
  });
});
