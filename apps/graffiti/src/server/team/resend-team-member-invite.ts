import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "../../../db/client";
import { teamMemberInvites } from "../../../db/schema/index";
import { sendTeamMemberInviteEmail } from "./create-team-member-invites";
import { getInviteExpiry } from "./pending-invite";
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
 * Sends a pending or expired invite again with a new link that works for another week, and stops the old link. For
 * someone who may manage people in the team.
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
        permission: "people.manage",
      }),
    with: {
      invites: {
        where: and(
          eq(teamMemberInvites.id, invitationId),
          eq(teamMemberInvites.status, TeamMemberInviteStatus.PENDING),
        ),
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

  const [renewedInvitation] = await db
    .update(teamMemberInvites)
    .set({
      token: nanoid(32),
      expiresAt: getInviteExpiry(),
      resentAt: new Date(),
    })
    .where(
      and(
        eq(teamMemberInvites.id, invitation.id),
        eq(teamMemberInvites.status, TeamMemberInviteStatus.PENDING),
      ),
    )
    .returning();

  if (!renewedInvitation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Invitation does not exist",
    });
  }

  await sendTeamMemberInviteEmail({
    email: renewedInvitation.email,
    token: renewedInvitation.token,
    senderName: userName,
    team,
  });
};
