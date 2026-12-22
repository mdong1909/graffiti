import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMemberInvites } from "../../../db/schema/index";
import { sendTeamMemberInviteEmail } from "./create-team-member-invites";
import { getMemberRoles } from "./get-member-roles";
import { buildTeamAccessCondition } from "./team-access";

type ResendTeamMemberInviteOptions = {
  /**
   * The ID of the user who is initiating this action.
   */
  userId: number;

  /**
   * The name of the user who is initiating this action.
   */
  userName: string;

  teamId: number;

  invitationId: string;
};

/**
 * Resends the email for a member invite, for the team's managers, never for a role above the caller's.
 */
export const resendTeamMemberInvite = async ({
  userId,
  userName,
  teamId,
  invitationId,
}: ResendTeamMemberInviteOptions): Promise<void> => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    with: {
      invites: {
        where: eq(teamMemberInvites.id, invitationId),
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User is not a valid member of the team.",
    });
  }

  const invitation = team.invites[0];

  if (!invitation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Invitation does not exist",
    });
  }

  const { teamRole: currentTeamRole } = await getMemberRoles({
    teamId: team.id,
    reference: {
      type: "User",
      id: userId,
    },
  });

  if (!isTeamRoleWithinUserHierarchy(currentTeamRole, invitation.role)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You cannot resend an invite for a member with a higher role",
    });
  }

  await sendTeamMemberInviteEmail({
    email: invitation.email,
    token: invitation.token,
    senderName: userName,
    team,
  });
};
