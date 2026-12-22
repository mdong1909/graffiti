import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { TAdminTeamRoleSelection } from "@graffiti/shared/types/admin/team.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, teams } from "../../../db/schema/index";

type AdminUpdateTeamMemberRoleOptions = {
  teamId: number;
  userId: number;
  role: TAdminTeamRoleSelection;
};

/**
 * Updates a team member's role as an admin, bypassing the usual role hierarchy. `OWNER` transfers ownership and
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
        where: eq(teamMembers.userId, userId),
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
      await tx
        .update(teams)
        .set({
          ownerUserId: userId,
        })
        .where(eq(teams.id, team.id));

      await tx
        .update(teamMembers)
        .set({
          role: TeamMemberRole.ADMIN,
        })
        .where(eq(teamMembers.id, member.id));
    });

    return;
  }

  if (member.role === role) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "User already has this role",
    });
  }

  if (userId === team.ownerUserId && role !== TeamMemberRole.ADMIN) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Team owner must be an admin. Transfer ownership first.",
    });
  }

  await db
    .update(teamMembers)
    .set({
      role,
    })
    .where(and(eq(teamMembers.id, member.id), eq(teamMembers.teamId, team.id)));
};
