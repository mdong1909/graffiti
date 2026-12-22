import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../../db/client";
import { teamMembers } from "../../../../../db/schema/index";
import {
  seedTeam,
  seedTeamForOwner,
  seedTeamMember,
  seedTeamMembers,
} from "../../../../../db/seed/teams";
import { seedUser } from "../../../../../db/seed/users";
import { assertFound } from "../../../../../db/seed/utils";
import { createTestDb } from "../../../../../db/testing/test-db";
import { callFateAs } from "../../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

describe("adminTeam", () => {
  it("shows someone in two teams as a separate member of each, with that team's role", async () => {
    const { owner, team: teamA } = await seedTeam();
    const member = await seedTeamMember({ teamId: teamA.id, role: TeamMemberRole.MEMBER });
    const teamB = await seedTeamForOwner({ ownerUserId: owner.id });
    const { user: admin } = await seedUser({ isAdmin: true });

    await seedTeamMembers({
      teamId: teamB.id,
      members: [{ email: member.email, role: TeamMemberRole.ADMIN }],
    });

    const expectMember = async (teamId: number, teamRole: TeamMemberRole) => {
      const { id } = assertFound(
        await db.query.teamMembers.findFirst({
          where: and(eq(teamMembers.userId, member.id), eq(teamMembers.teamId, teamId)),
        }),
        "team member",
      );

      const result = await callFateAs(admin.id, {
        kind: "query",
        name: "adminTeam",
        args: {
          id: teamId,
        },
        select: ["members.id", "members.userId", "members.teamRole"],
      });

      expect(result).toMatchObject({
        ok: true,
        data: {
          members: {
            items: expect.arrayContaining([
              expect.objectContaining({
                node: expect.objectContaining({ id, userId: member.id, teamRole }),
              }),
            ]),
          },
        },
      });
    };

    await expectMember(teamA.id, TeamMemberRole.MEMBER);
    await expectMember(teamB.id, TeamMemberRole.ADMIN);
  });
});
