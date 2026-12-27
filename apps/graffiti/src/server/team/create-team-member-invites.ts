import { sendMail } from "@graffiti/email/mailer";
import { TeamInviteEmailTemplate } from "@graffiti/email/templates/team-invite";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import type { Estate } from "@graffiti/shared/records/rows.ts";
import type { TCreateTeamMemberInvitesRequest } from "@graffiti/shared/types/team/create-team-member-invites.types.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, inArray, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createElement } from "react";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";
import { getEmailContext } from "../email/get-email-context";
import { getInviteExpiry, isPendingInvite } from "./pending-invite";
import { buildTeamAccessCondition } from "./team-access";

export type CreateTeamMemberInvitesOptions = {
  userId: number;
  userName: string;
  estateId: number;
  invitations: TCreateTeamMemberInvitesRequest["invitations"];
};

/**
 * Invites people by email to join a team, skipping current members and pending invites. For someone who
 * may manage people in the team, who may give any role and make anyone an admin.
 */
export const createTeamMemberInvites = async ({
  userId,
  userName,
  estateId,
  invitations,
}: CreateTeamMemberInvitesOptions): Promise<void> => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "people.manage",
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

  const invitesToCreate: Array<typeof estateMemberInvites.$inferInsert> = usersToInvite.map(
    ({ email, role, isAdmin }) => ({
      id: generateDatabaseId("member_invite"),
      email,
      estateId: team.id,
      role,
      isAdmin,
      token: nanoid(32),
      expiresAt: getInviteExpiry(),
    }),
  );

  if (invitesToCreate.length > 0) {
    await db.transaction(async (tx) => {
      // Only expired ones are left to match here, and the new invite takes their place.
      await tx.delete(estateMemberInvites).where(
        and(
          eq(estateMemberInvites.estateId, team.id),
          eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
          inArray(
            sql`lower(${estateMemberInvites.email})`,
            invitesToCreate.map(({ email }) => email),
          ),
        ),
      );

      await tx.insert(estateMemberInvites).values(invitesToCreate);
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
  team: Pick<Estate, "id" | "name">;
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

  const { emailsDisabled } = await getEmailContext({ estateId: team.id });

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
