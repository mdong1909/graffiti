import { db } from "@db/client";
import { teamMembers } from "@db/schema/index";
import { seedInvite, seedTeamMembers } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { nanoid } from "@graffiti/shared/id.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { apiSignin } from "../../fixtures/authentication";
import { callFate } from "../../fixtures/fate";
import { expect, test } from "../../fixtures/test";
import type { Page } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

test.describe("[TEAM_MEMBER_PERMISSIONS]: member deletion", () => {
  test("a manager cannot delete an admin", async ({ page }) => {
    const { team } = await seedUser();

    const [managerUser, adminUser] = await seedTeamMembers({
      teamId: team.id,
      members: [
        { name: "Manager", role: TeamMemberRole.MANAGER },
        { name: "Admin", role: TeamMemberRole.ADMIN },
      ],
    });

    const adminMember = await getTeamMember(adminUser.id, team.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await deleteMembers(page, team.id, [adminMember.id]);

    expect(res.ok).toBe(false);
    expect((await findTeamMember(adminMember.id))?.endedAt).toBeNull();
  });

  test("a manager cannot delete the team owner", async ({ page }) => {
    const { user: ownerUser, team } = await seedUser();

    const [managerUser] = await seedTeamMembers({
      teamId: team.id,
      members: [{ name: "Manager", role: TeamMemberRole.MANAGER }],
    });

    const ownerMember = await getTeamMember(ownerUser.id, team.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await deleteMembers(page, team.id, [ownerMember.id]);

    expect(res.ok).toBe(false);
    expect((await findTeamMember(ownerMember.id))?.endedAt).toBeNull();
  });

  test("an admin cannot delete the team owner", async ({ page }) => {
    const { user: ownerUser, team } = await seedUser();

    const [adminUser] = await seedTeamMembers({
      teamId: team.id,
      members: [{ name: "Admin", role: TeamMemberRole.ADMIN }],
    });

    const ownerMember = await getTeamMember(ownerUser.id, team.id);

    await apiSignin({ page, email: adminUser.email, redirectPath: null });

    const res = await deleteMembers(page, team.id, [ownerMember.id]);

    expect(res.ok).toBe(false);
    expect((await findTeamMember(ownerMember.id))?.endedAt).toBeNull();
  });

  test("a manager can still delete a regular member", async ({ page }) => {
    const { team } = await seedUser();

    const [managerUser, memberUser] = await seedTeamMembers({
      teamId: team.id,
      members: [
        { name: "Manager", role: TeamMemberRole.MANAGER },
        { name: "Member", role: TeamMemberRole.MEMBER },
      ],
    });

    const member = await getTeamMember(memberUser.id, team.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await deleteMembers(page, team.id, [member.id]);

    expect(res.ok).toBe(true);
    expect((await findTeamMember(member.id))?.endedAt).toBeInstanceOf(Date);
  });

  test("cannot delete a member of another team through a team the caller manages", async ({
    page,
  }) => {
    const { user: ownerUser, team } = await seedUser();
    const { team: otherTeam } = await seedUser();

    const [otherMemberUser] = await seedTeamMembers({
      teamId: otherTeam.id,
      members: [{ name: "Other member", role: TeamMemberRole.MEMBER }],
    });

    const otherMember = await getTeamMember(otherMemberUser.id, otherTeam.id);

    await apiSignin({ page, email: ownerUser.email, redirectPath: null });

    await deleteMembers(page, team.id, [otherMember.id]);

    expect((await findTeamMember(otherMember.id))?.endedAt).toBeNull();
  });
});

test.describe("[TEAM_MEMBER_PERMISSIONS]: member role update", () => {
  test("a manager cannot promote a member to admin", async ({ page }) => {
    const { team } = await seedUser();

    const [managerUser, memberUser] = await seedTeamMembers({
      teamId: team.id,
      members: [
        { name: "Manager", role: TeamMemberRole.MANAGER },
        { name: "Member", role: TeamMemberRole.MEMBER },
      ],
    });

    const member = await getTeamMember(memberUser.id, team.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await callFate(page, {
      kind: "mutation",
      name: "team.updateMember",
      input: {
        teamId: team.id,
        memberId: member.id,
        data: {
          role: TeamMemberRole.ADMIN,
        },
      },
      select: ["id"],
    });

    expect(res.ok).toBe(false);
    expect((await findTeamMember(member.id))?.role).toBe(TeamMemberRole.MEMBER);
  });
});

test.describe("[TEAM_MEMBER_PERMISSIONS]: invite resend", () => {
  test("a manager cannot resend an admin-role invite", async ({ page }) => {
    const { team } = await seedUser();

    const [managerUser] = await seedTeamMembers({
      teamId: team.id,
      members: [{ name: "Manager", role: TeamMemberRole.MANAGER }],
    });

    const adminInvite = await createPendingInvite(team.id, TeamMemberRole.ADMIN);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await resendInvite(page, team.id, adminInvite.id);

    expect(res.ok).toBe(false);
  });

  test("a manager can resend a member-role invite", async ({ page }) => {
    const { team } = await seedUser();

    const [managerUser] = await seedTeamMembers({
      teamId: team.id,
      members: [{ name: "Manager", role: TeamMemberRole.MANAGER }],
    });

    const memberInvite = await createPendingInvite(team.id, TeamMemberRole.MEMBER);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await resendInvite(page, team.id, memberInvite.id);

    expect(res.ok).toBe(true);
  });
});

// Called directly rather than through the UI: the checks live on the server, and the UI may only hide a button.
const deleteMembers = async (page: Page, teamId: number, memberIds: Array<string>) =>
  await callFate(page, {
    kind: "mutation",
    name: "team.deleteMembers",
    input: {
      teamId,
      memberIds,
    },
    select: ["id"],
  });

const resendInvite = async (page: Page, teamId: number, invitationId: string) =>
  await callFate(page, {
    kind: "mutation",
    name: "team.resendInvite",
    input: {
      teamId,
      invitationId,
    },
    select: ["id"],
  });

const getTeamMember = async (userId: number, teamId: number) =>
  assertFound(
    await db.query.teamMembers.findFirst({
      where: and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, teamId)),
    }),
    "team member",
  );

const findTeamMember = async (memberId: string) =>
  await db.query.teamMembers.findFirst({
    where: eq(teamMembers.id, memberId),
  });

const createPendingInvite = async (teamId: number, role: TeamMemberRole) =>
  await seedInvite({
    email: `invite-${nanoid()}@test.graffiti.test`,
    teamId,
    role,
  });
