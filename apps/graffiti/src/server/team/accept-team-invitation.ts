import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, ne } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMemberInvites, teamMembers } from "../../../db/schema/index";
import { jobs } from "../jobs/client";
import { findUserByProvidedEmail } from "../user/find-user-by-provided-email";

export type AcceptTeamInvitationOptions = {
  token: string;
};

export const acceptTeamInvitation = async ({ token }: AcceptTeamInvitationOptions) => {
  const teamMemberInvite = await db.query.teamMemberInvites.findFirst({
    where: and(
      eq(teamMemberInvites.token, token),
      ne(teamMemberInvites.status, TeamMemberInviteStatus.DECLINED),
    ),
  });

  if (!teamMemberInvite) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (teamMemberInvite.status === TeamMemberInviteStatus.ACCEPTED) {
    return;
  }

  const user = await findUserByProvidedEmail({ email: teamMemberInvite.email });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User must exist to accept a team invitation",
    });
  }

  const existingMember = await db.query.teamMembers.findFirst({
    where: and(eq(teamMembers.userId, user.id), eq(teamMembers.teamId, teamMemberInvite.teamId)),
    columns: {
      id: true,
    },
  });

  if (existingMember) {
    return;
  }

  await addUserToTeam({
    userId: user.id,
    teamId: teamMemberInvite.teamId,
    role: teamMemberInvite.role,
  });

  await db
    .update(teamMemberInvites)
    .set({
      status: TeamMemberInviteStatus.ACCEPTED,
    })
    .where(eq(teamMemberInvites.id, teamMemberInvite.id));
};

/**
 * Adds the user to the team with the role, and tells the team's managers unless `bypassEmail` is set.
 */
export const addUserToTeam = async ({
  userId,
  teamId,
  role,
  bypassEmail = false,
}: {
  userId: number;
  teamId: number;
  role: TeamMemberRole;
  bypassEmail?: boolean;
}) => {
  await db.insert(teamMembers).values({
    id: generateDatabaseId("member"),
    userId,
    teamId,
    role,
  });

  if (!bypassEmail) {
    await jobs.triggerJob({
      name: "send.team-member-joined.email",
      payload: {
        teamId,
        memberUserId: userId,
      },
    });
  }
};
