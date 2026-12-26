import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberInviteStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { teamGlobalSettings, teamMembers, teams } from "../../../../db/schema/index";
import { seedInvite, seedTeam, seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const readTeamMembers = async (userId: number | null, teamId: number) =>
  await callFateAs(userId, {
    kind: "query",
    name: "teamMembers",
    args: {
      teamId,
    },
    select: ["id", "count", "members.email"],
  });

const updateTeamSettings = async (userId: number | null, teamId: number) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "team.updateSettings",
    input: {
      teamId,
      data: {
        includeSigningCertificate: false,
      },
    },
    select: ["id"],
  });

const updateMcstNumber = async (userId: number | null, teamId: number, mcstNumber: string | null) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "team.updateSettings",
    input: {
      teamId,
      data: {
        mcstNumber,
      },
    },
    select: ["id", "teamSettings"],
  });

const findMcstNumber = async (teamId: number) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    with: {
      teamGlobalSettings: true,
    },
  });

  return assertFound(team, "team").teamGlobalSettings.mcstNumber;
};

const findIncludeSigningCertificate = async (teamId: number) => {
  const [settings] = await db
    .select({
      includeSigningCertificate: teamGlobalSettings.includeSigningCertificate,
    })
    .from(teamGlobalSettings)
    .innerJoin(teams, eq(teams.teamGlobalSettingsId, teamGlobalSettings.id))
    .where(eq(teams.id, teamId));

  return assertFound(settings, "team settings").includeSigningCertificate;
};

const findMemberId = async (teamId: number, userId: number) => {
  const member = await db.query.teamMembers.findFirst({
    where: and(
      eq(teamMembers.userId, userId),
      isNull(teamMembers.endedAt),
      eq(teamMembers.teamId, teamId),
    ),
  });

  return member?.id ?? null;
};

describe("team access through fate", () => {
  it("refuses a signed-out caller", async () => {
    const { team } = await seedTeam();
    const refused = {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
      },
    };

    expect(await readTeamMembers(null, team.id)).toMatchObject(refused);
    expect(await updateTeamSettings(null, team.id)).toMatchObject(refused);
    expect(await findIncludeSigningCertificate(team.id)).toBe(true);
  });

  it("lets a team's admin read the members and change the settings", async () => {
    const { team, owner } = await seedTeam();

    expect(JSON.stringify(await readTeamMembers(owner.id, team.id))).toContain(owner.email);
    expect(await updateTeamSettings(owner.id, team.id)).toMatchObject({ ok: true });
    expect(await findIncludeSigningCertificate(team.id)).toBe(false);
  });

  it("hides the members from a user of another team", async () => {
    const { team } = await seedTeam();
    const { user: outsider } = await seedUser();

    expect(await readTeamMembers(outsider.id, team.id)).toEqual({ ok: true, data: null });
  });

  it("keeps a user of another team from changing the settings, members, name or invites", async () => {
    const { team } = await seedTeam();
    const { user: outsider } = await seedUser();
    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
    const memberId = assertFound(await findMemberId(team.id, member.id), "team member");

    const removal = await callFateAs(outsider.id, {
      kind: "mutation",
      name: "team.deleteMembers",
      input: {
        teamId: team.id,
        memberIds: [memberId],
      },
      select: ["id"],
    });
    const rename = await callFateAs(outsider.id, {
      kind: "mutation",
      name: "team.update",
      input: {
        teamId: team.id,
        data: {
          name: "Taken over",
        },
      },
      select: ["id"],
    });
    const invite = await callFateAs(outsider.id, {
      kind: "mutation",
      name: "team.inviteMembers",
      input: {
        teamId: team.id,
        invitations: [
          {
            email: "intruder@test.graffiti.test",
            role: TeamMemberRole.AGENT,
            isAdmin: true,
          },
        ],
      },
      select: ["id"],
    });

    expect((await updateTeamSettings(outsider.id, team.id)).ok).toBe(false);
    expect([removal.ok, rename.ok, invite.ok]).toEqual([false, false, false]);

    const storedTeam = await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
      with: {
        invites: true,
      },
    });

    expect(await findIncludeSigningCertificate(team.id)).toBe(true);
    expect(await findMemberId(team.id, member.id)).toBe(memberId);
    expect(storedTeam).toMatchObject({ name: team.name, invites: [] });
  });

  it("lets a council member read the members but not the invites or change settings", async () => {
    const { team, owner } = await seedTeam();
    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

    const update = await updateTeamSettings(member.id, team.id);
    const invites = await callFateAs(member.id, {
      kind: "query",
      name: "teamMemberInvites",
      args: {
        teamId: team.id,
      },
      select: ["count", "invites.email"],
    });

    expect(JSON.stringify(await readTeamMembers(member.id, team.id))).toContain(owner.email);
    expect(refusalCodeOf(update)).toBe(AppErrorCode.UNAUTHORIZED);
    expect(await findIncludeSigningCertificate(team.id)).toBe(true);
    expect(refusalCodeOf(invites)).toBe(AppErrorCode.UNAUTHORIZED);
  });

  it("saves the estate's MCST number trimmed, and clears it when it's empty", async () => {
    const { team, owner } = await seedTeam();

    const update = await updateMcstNumber(owner.id, team.id, "  MCST Plan No. 1234 ");

    expect(update.ok).toBe(true);
    expect(JSON.stringify(update)).toContain("MCST Plan No. 1234");
    expect(await findMcstNumber(team.id)).toBe("MCST Plan No. 1234");

    // Another setting's save leaves it alone.
    await updateTeamSettings(owner.id, team.id);
    expect(await findMcstNumber(team.id)).toBe("MCST Plan No. 1234");

    expect((await updateMcstNumber(owner.id, team.id, "   ")).ok).toBe(true);
    expect(await findMcstNumber(team.id)).toBeNull();
  });

  it("refuses an MCST number that is too long or holds invisible characters", async () => {
    const { team, owner } = await seedTeam();

    await updateMcstNumber(owner.id, team.id, "1234");

    expect((await updateMcstNumber(owner.id, team.id, "1".repeat(51))).ok).toBe(false);
    expect((await updateMcstNumber(owner.id, team.id, "12\u200b34")).ok).toBe(false);
    expect((await updateMcstNumber(owner.id, team.id, "12\u000034")).ok).toBe(false);
    expect(await findMcstNumber(team.id)).toBe("1234");
  });

  it("keeps anyone who can't manage the estate from changing its MCST number", async () => {
    const { team, owner } = await seedTeam();
    const { user: outsider } = await seedUser();
    const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
    const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

    await updateMcstNumber(owner.id, team.id, "1234");

    for (const userId of [null, outsider.id, council.id, agent.id]) {
      const update = await updateMcstNumber(userId, team.id, "9999");

      expect(refusalCodeOf(update)).toBe(AppErrorCode.UNAUTHORIZED);
    }

    expect(await findMcstNumber(team.id)).toBe("1234");
  });

  it("lists only the invites sent to the viewer", async () => {
    const { team } = await seedTeam();
    const { user: invitee } = await seedUser();

    const ownInvite = await seedInvite({ email: invitee.email, teamId: team.id });
    const otherInvite = await seedInvite({ email: seedTestEmail(), teamId: team.id });

    const invitations = await callFateAs(invitee.id, {
      kind: "query",
      name: "teamInvitations",
      args: {
        status: TeamMemberInviteStatus.PENDING,
      },
      select: ["invitations.token"],
    });

    expect(JSON.stringify(invitations)).toContain(ownInvite.token);
    expect(JSON.stringify(invitations)).not.toContain(otherInvite.token);
  });
});
