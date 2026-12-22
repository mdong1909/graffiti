import { db } from "@graffiti/db";
import { TeamMemberInviteStatus } from "@graffiti/db/enums";
import { teamMemberInvites } from "@graffiti/db/schema";
import type { Team } from "@graffiti/db/types";
import { sendMail } from "@graffiti/email/mailer";
import { TeamInviteEmailTemplate } from "@graffiti/email/templates/team-invite";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createElement } from "react";

import { getAppUrl } from "../../constants/app";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TCreateTeamMemberInvitesRequest } from "../../types/team/create-team-member-invites.types";
import { generateDatabaseId } from "../../universal/id";
import { logger } from "../../utils/logger";
import { isTeamRoleWithinUserHierarchy } from "../../utils/teams";
import { getEmailContext } from "../email/get-email-context";
import { getMemberRoles } from "./get-member-roles";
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
        columns: {},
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
        where: eq(teamMemberInvites.status, TeamMemberInviteStatus.PENDING),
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
  const teamMemberInviteEmails = new Set(team.invites.map((invite) => invite.email));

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
    }),
  );

  if (invitesToCreate.length > 0) {
    await db.insert(teamMemberInvites).values(invitesToCreate);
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

  const { branding, emailsDisabled } = await getEmailContext({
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
    branding,
  });
};
