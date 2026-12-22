import { sendMail } from "@graffiti/email/mailer";
import { TeamInviteEmailTemplate } from "@graffiti/email/templates/team-invite";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import type { Team } from "@graffiti/shared/records/rows.ts";
import type { TCreateTeamMemberInvitesRequest } from "@graffiti/shared/types/team/create-team-member-invites.types.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";
import { and, eq, inArray, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createElement } from "react";

import { db } from "../../../db/client";
import { teamMemberInvites } from "../../../db/schema/index";
import { getEmailContext } from "../email/get-email-context";
import { getMemberRoles } from "./get-member-roles";
import { getInviteExpiry, isPendingInvite } from "./pending-invite";
import { buildTeamAccessCondition } from "./team-access";

export type CreateTeamMemberInvitesOptions = {
  userId: number;
  userName: string;
  teamId: number;
  invitations: TCreateTeamMemberInvitesRequest["invitations"];
};

/**
 * Invites people by email to join a team, skipping current members and pending invites. Only managers may, and
 * never to a role above their own.
 */
export const createTeamMemberInvites = async ({
  userId,
  userName,
  teamId,
  invitations,
}: CreateTeamMemberInvitesOptions): Promise<void> => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    with: {
      members: {
        columns: {
          endedAt: true,
        },
        with: {
          user: {
            columns: {
              id: true,
              email: true,
            },
          },
        },
      },
      invites: {
        where: isPendingInvite(),
      },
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

  const teamMemberEmails = new Set(team.members.map((member) => member.user.email.toLowerCase()));
  const teamMemberInviteEmails = new Set(team.invites.map((invite) => invite.email.toLowerCase()));

  const endedMemberEmails = new Set(
    team.members
      .filter((member) => member.endedAt !== null)
      .map((member) => member.user.email.toLowerCase()),
  );

  const endedInvitation = invitations.find(({ email }) => endedMemberEmails.has(email));

  if (endedInvitation) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "A person whose membership ended cannot be invited again",
      userMessage: `${endedInvitation.email} was a member before. An admin can switch their account back on instead.`,
    });
  }

  const usersToInvite = invitations.filter(
    (invitation) =>
      !teamMemberEmails.has(invitation.email) && !teamMemberInviteEmails.has(invitation.email),
  );

  const unauthorizedRoleAccess = usersToInvite.some(
    ({ role }) => !isTeamRoleWithinUserHierarchy(currentTeamRole, role),
  );

  if (unauthorizedRoleAccess) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "User does not have permission to set high level roles",
    });
  }

  const invitesToCreate: Array<typeof teamMemberInvites.$inferInsert> = usersToInvite.map(
    ({ email, role }) => ({
      id: generateDatabaseId("member_invite"),
      email,
      teamId: team.id,
      role,
      token: nanoid(32),
      expiresAt: getInviteExpiry(),
    }),
  );

  if (invitesToCreate.length > 0) {
    await db.transaction(async (tx) => {
      // Only expired ones are left to match here, and the new invite takes their place.
      await tx.delete(teamMemberInvites).where(
        and(
          eq(teamMemberInvites.teamId, team.id),
          eq(teamMemberInvites.status, TeamMemberInviteStatus.PENDING),
          inArray(
            sql`lower(${teamMemberInvites.email})`,
            invitesToCreate.map(({ email }) => email),
          ),
        ),
      );

      await tx.insert(teamMemberInvites).values(invitesToCreate);
    });
  }

  const sendEmailResult = await Promise.allSettled(
    invitesToCreate.map(async ({ email, token }) =>
      sendTeamMemberInviteEmail({
        email,
        token,
        team,
        senderName: userName,
      }),
    ),
  );

  const sendEmailResultErrorList = sendEmailResult.filter(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );

  if (sendEmailResultErrorList.length > 0) {
    logger.error(JSON.stringify(sendEmailResultErrorList));

    throw new AppError("EmailDeliveryFailed", {
      message: "Failed to send invite emails to one or more users.",
      userMessage: `Failed to send invites to ${sendEmailResultErrorList.length}/${invitesToCreate.length} users.`,
    });
  }
};

type SendTeamMemberInviteEmailOptions = {
  email: string;
  senderName: string;
  token: string;
  team: Pick<Team, "id" | "name">;
};

/**
 * Send an email to a user inviting them to join a team.
 */
export const sendTeamMemberInviteEmail = async ({
  email,
  senderName,
  token,
  team,
}: SendTeamMemberInviteEmailOptions) => {
  const template = createElement(TeamInviteEmailTemplate, {
    assetBaseUrl: getAppUrl(),
    baseUrl: getAppUrl(),
    senderName,
    token,
    teamName: team.name,
  });

  const { emailsDisabled } = await getEmailContext({
    emailType: "INTERNAL",
    source: {
      type: "team",
      teamId: team.id,
    },
  });

  // Member invites can be sent to anyone, so block them when the team has email sending disabled.
  if (emailsDisabled) {
    return;
  }

  await sendMail({
    to: email,
    subject: `You have been invited to join ${team.name} on Graffiti`,
    react: template,
  });
};
