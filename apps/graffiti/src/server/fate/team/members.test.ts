import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { teamMemberInvites, teamMembers } from "../../../../db/schema/index";
import { seedInvite, seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { runJobsInProcess } from "../../jobs/run-jobs-in-process";
import { acceptTeamInvitation } from "../../team/accept-team-invitation";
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
    admin: await seedTeamMember({ teamId: team.id, isAdmin: true }),
    agent: await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT }),
    council: await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL }),
  };
};

describe("managing the estate's people", () => {
  it("lets an admin change a role and who is an admin, resend an admin's invite and remove someone", async () => {
    const { emailsTo } = runJobsInProcess();
    const { team, admin, council } = await seedTeamOfEachRole();
    const memberId = await memberIdOf(council.id, team.id);
    const { id: invitationId } = await seedInvite({
      email: "new-admin@test.graffiti.test",
      teamId: team.id,
      isAdmin: true,
    });

    for (const access of [
      { role: TeamMemberRole.COUNCIL, isAdmin: true },
      { role: TeamMemberRole.AGENT, isAdmin: false },
    ]) {
      expect(
        await mutate(admin.id, "team.updateMember", {
          teamId: team.id,
          memberId,
          data: access,
        }),
      ).toMatchObject({ ok: true });
      expect(await findMember(memberId)).toMatchObject(access);
    }

    expect(
      await mutate(admin.id, "team.resendInvite", { teamId: team.id, invitationId }),
    ).toMatchObject({ ok: true });
    expect(emailsTo("new-admin@test.graffiti.test")).toHaveLength(1);
    expect(
      await db.query.teamMemberInvites.findFirst({
        where: eq(teamMemberInvites.id, invitationId),
      }),
    ).toMatchObject({
      resentAt: expect.any(Date),
    });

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
            role: TeamMemberRole.AGENT,
            isAdmin: true,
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
              isAdmin: false,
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

const findInvite = async (email: string) =>
  assertFound(
    await db.query.teamMemberInvites.findFirst({
      where: eq(teamMemberInvites.email, email),
    }),
    "invite",
  );

describe("team.inviteMembers", () => {
  it("emails each person a link, which they join with unless the invite was taken back", async () => {
    const { emailsTo } = runJobsInProcess({ hold: ["internal.seal-document"] });
    const { user: owner, team } = await seedUser();
    const { user: invited } = await seedUser();
    const { user: uninvited } = await seedUser();
    const emails = [invited.email, uninvited.email];

    expect(
      await mutate(owner.id, "team.inviteMembers", {
        teamId: team.id,
        invitations: emails.map((email) => ({
          email,
          role: TeamMemberRole.AGENT,
          isAdmin: false,
        })),
      }),
    ).toMatchObject({ ok: true });
    expect(emails.map((email) => emailsTo(email).length)).toEqual([1, 1]);

    const { token } = await findInvite(invited.email);
    const takenBack = await findInvite(uninvited.email);

    expect(
      await mutate(owner.id, "team.deleteInvites", {
        teamId: team.id,
        invitationIds: [takenBack.id],
      }),
    ).toMatchObject({ ok: true });

    await acceptTeamInvitation({ token });
    await expect(acceptTeamInvitation({ token: takenBack.token })).rejects.toThrow();

    const joined = await db.query.teamMembers.findMany({
      where: and(
        eq(teamMembers.teamId, team.id),
        inArray(teamMembers.userId, [invited.id, uninvited.id]),
      ),
    });

    expect(joined).toMatchObject([
      { userId: invited.id, role: TeamMemberRole.AGENT, isAdmin: false },
    ]);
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
            isAdmin: false,
          },
        }),
        await mutate(id, "team.deleteMembers", { teamId: team.id, memberIds: [memberId] }),
      ];

      expect(results.map(({ ok }) => ok)).toEqual([false, false]);
    }

    expect(await findMember(memberId)).toMatchObject({
      role: TeamMemberRole.AGENT,
      isAdmin: true,
      endedAt: null,
    });
    expect(startedJobs).toEqual([]);
  });

  it("can change between agent and council, and stays an admin", async () => {
    const { user: owner, team } = await seedUser();
    const memberId = await memberIdOf(owner.id, team.id);
    const access = { role: TeamMemberRole.COUNCIL, isAdmin: true };

    expect(
      await mutate(owner.id, "team.updateMember", { teamId: team.id, memberId, data: access }),
    ).toMatchObject({ ok: true });
    expect(await findMember(memberId)).toMatchObject(access);
  });
});
