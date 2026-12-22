import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMemberInvites } from "../../../db/schema/index";
import { getMemberRoles } from "./get-member-roles";
import { buildTeamAccessCondition } from "./team-access";

type DeleteTeamMemberInvitesOptions = {
  userId: number;
  teamId: number;
  invitationIds: Array<string>;
};

/**
 * Deletes invites of the team, for its managers, refusing all of them if one is for a role above the caller's.
 */
export const deleteTeamMemberInvites = async ({
  userId,
  teamId,
  invitationIds,
}: DeleteTeamMemberInvitesOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const { teamRole: currentTeamRole } = await getMemberRoles({
    teamId: team.id,
    reference: {
      type: "User",
      id: userId,
    },
  });

  const whereClause = and(
    inArray(teamMemberInvites.id, invitationIds),
    eq(teamMemberInvites.teamId, team.id),
  );

  const invitesToDelete = await db.query.teamMemberInvites.findMany({
    where: whereClause,
    columns: {
      id: true,
      role: true,
    },
  });

  const hasUnauthorizedRoleAccess = invitesToDelete.some(
    (invite) => !isTeamRoleWithinUserHierarchy(currentTeamRole, invite.role),
  );

  if (hasUnauthorizedRoleAccess) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "User does not have permission to delete invitations for higher roles",
    });
  }

  await db.delete(teamMemberInvites).where(whereClause);
};
