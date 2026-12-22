import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { TAdminTeamRoleSelection } from "@graffiti/shared/types/admin/team.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, teams } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";
import { setMemberRole } from "../team/set-member-role";

type AdminUpdateTeamMemberRoleOptions = {
  teamId: number;
  userId: number;
  role: TAdminTeamRoleSelection;
};

/**
 * Updates a team member's role as an admin. `OWNER` transfers ownership and
 * makes the member an admin.
 */
export const adminUpdateTeamMemberRole = async ({
  teamId,
  userId,
  role,
}: AdminUpdateTeamMemberRoleOptions) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    columns: {
      id: true,
      ownerUserId: true,
    },
    with: {
      members: {
        where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const [member] = team.members;

  if (!member) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User is not a member of this team",
    });
  }

  if (role === "OWNER") {
    if (team.ownerUserId === userId) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "User is already the owner of this team",
      });
    }

    await db.transaction(async (tx) => {
      // This update takes the team's lock, which `endMemberships` and `setMemberRole` also take, so the check below cannot go stale.
      await tx
        .update(teams)
        .set({
          ownerUserId: userId,
        })
        .where(eq(teams.id, team.id));

      const [newOwner] = await tx
        .update(teamMembers)
        .set({
          role: TeamMemberRole.ADMIN,
        })
        .where(and(eq(teamMembers.id, member.id), isActiveMember(teamMembers)))
        .returning({ id: teamMembers.id });

      if (!newOwner) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "User is not a member of this team",
        });
      }
    });

    return;
  }

  await setMemberRole({
    teamId: team.id,
    member: {
      userId,
    },
    role,
  });
};
