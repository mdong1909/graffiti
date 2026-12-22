import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { teamMembers, teams } from "../../../../db/schema/index";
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
    agent: await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT }),
    council: await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL }),
  };
};

describe("managing the estate's people", () => {
  it("lets an admin change any role but the owner's, resend an admin's invite and remove someone", async () => {
    const { emailsTo } = runJobsInProcess();
    const { team, admin, council } = await seedTeamOfEachRole();
    const memberId = await memberIdOf(council.id, team.id);
    const { id: invitationId } = await seedInvite({
      email: "new-admin@test.graffiti.test",
      teamId: team.id,
      role: TeamMemberRole.ADMIN,
    });

    for (const role of [TeamMemberRole.ADMIN, TeamMemberRole.AGENT]) {
      expect(
        await mutate(admin.id, "team.updateMember", {
          teamId: team.id,
          memberId,
          data: {
            role,
          },
        }),
      ).toMatchObject({ ok: true });
      expect((await findMember(memberId)).role).toBe(role);
    }

    expect(
      await mutate(admin.id, "team.resendInvite", { teamId: team.id, invitationId }),
    ).toMatchObject({ ok: true });
    expect(emailsTo("new-admin@test.graffiti.test")).toHaveLength(1);

    expect(
      await mutate(admin.id, "team.deleteMembers", { teamId: team.id, memberIds: [memberId] }),
    ).toMatchObject({ ok: true });
    expect((await findMember(memberId)).endedAt).toBeInstanceOf(Date);
  });

  it("refuses agents and council members, who cannot invite, promote, remove or resend", async () => {
    const { startedJobs } = runJobsInProcess();
    const { team, owner, agent, council } = await seedTeamOfEachRole();
    const ownerMemberId = await memberIdOf(owner.id, team.id);
    const { id: invitationId } = await seedInvite({
      email: "new-member@test.graffiti.test",
      teamId: team.id,
    });

    for (const { id } of [agent, council]) {
      const memberId = await memberIdOf(id, team.id);
      const before = await findMember(memberId);

      const results = [
        await mutate(id, "team.updateMember", {
          teamId: team.id,
          memberId,
          data: {
            role: TeamMemberRole.ADMIN,
          },
        }),
        await mutate(id, "team.deleteMembers", { teamId: team.id, memberIds: [ownerMemberId] }),
        await mutate(id, "team.resendInvite", { teamId: team.id, invitationId }),
        await mutate(id, "team.deleteInvites", { teamId: team.id, invitationIds: [invitationId] }),
        await mutate(id, "team.inviteMembers", {
          teamId: team.id,
          invitations: [
            {
              email: "friend@test.graffiti.test",
              role: TeamMemberRole.COUNCIL,
            },
          ],
        }),
      ];

      expect(results.map(refusalCodeOf)).toEqual(results.map(() => "UNAUTHORIZED"));
      expect(await findMember(memberId)).toEqual(before);
    }

    expect((await findMember(ownerMemberId)).endedAt).toBeNull();
    expect(startedJobs).toEqual([]);
  });

  it("doesn't reach a member of another team through a team the caller manages", async () => {
    runJobsInProcess();
    const { team, owner } = await seedTeamOfEachRole();
    const other = await seedTeamOfEachRole();
    const memberId = await memberIdOf(other.council.id, other.team.id);

    await mutate(owner.id, "team.deleteMembers", { teamId: team.id, memberIds: [memberId] });

    expect((await findMember(memberId)).endedAt).toBeNull();
  });
});

describe("the last admin", () => {
  it("cannot be demoted or removed, by themselves or another admin", async () => {
    const { startedJobs } = runJobsInProcess();
    const { user: owner, team } = await seedUser();
    const { user: otherAdmin } = await seedUser();
    const memberId = await memberIdOf(owner.id, team.id);

    for (const { id } of [owner, otherAdmin]) {
      const results = [
        await mutate(id, "team.updateMember", {
          teamId: team.id,
          memberId,
          data: {
            role: TeamMemberRole.COUNCIL,
          },
        }),
        await mutate(id, "adminTeamMember.updateRole", {
          teamId: team.id,
          userId: owner.id,
          role: TeamMemberRole.COUNCIL,
        }),
        await mutate(id, "team.deleteMembers", { teamId: team.id, memberIds: [memberId] }),
        await mutate(id, "adminTeamMember.delete", { teamId: team.id, memberId }),
      ];

      expect(results.map(({ ok }) => ok)).toEqual([false, false, false, false]);
    }

    expect(await findMember(memberId)).toMatchObject({
      role: TeamMemberRole.ADMIN,
      endedAt: null,
    });
    expect(startedJobs).toEqual([]);
  });

  it("can be demoted after handing the estate over, and the new owner cannot", async () => {
    const { user: owner, team } = await seedUser();
    const { user: otherAdmin } = await seedUser();
    const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

    expect(
      await mutate(otherAdmin.id, "adminTeamMember.promoteToOwner", {
        teamId: team.id,
        userId: council.id,
      }),
    ).toMatchObject({ ok: true });
    expect(
      await db.query.teams.findFirst({
        where: eq(teams.id, team.id),
      }),
    ).toMatchObject({ ownerUserId: council.id });

    const demote = async (userId: number) =>
      await mutate(otherAdmin.id, "adminTeamMember.updateRole", {
        teamId: team.id,
        userId,
        role: TeamMemberRole.AGENT,
      });

    expect((await demote(owner.id)).ok).toBe(true);
    expect((await demote(council.id)).ok).toBe(false);
    expect((await findMember(await memberIdOf(owner.id, team.id))).role).toBe(TeamMemberRole.AGENT);
    expect((await findMember(await memberIdOf(council.id, team.id))).role).toBe(
      TeamMemberRole.ADMIN,
    );
  });
});
