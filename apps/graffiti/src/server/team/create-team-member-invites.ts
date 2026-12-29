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
import type { Tx } from "../../../db/client";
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
          vendorId: true,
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

  const endedMember = team.members.find(
    ({ endedAt, user }) =>
      endedAt !== null && invitations.some(({ email }) => email === user.email.toLowerCase()),
  );

  if (endedMember) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "A person whose membership ended cannot be invited again",
      userMessage:
        endedMember.vendorId === null
          ? `${endedMember.user.email} was a member before. An admin can switch their account back on instead.`
          : `${endedMember.user.email} was a contractor before. Invite them from their vendor’s page instead.`,
    });
  }

  const usersToInvite = invitations.filter(
    (invitation) =>
      !teamMemberEmails.has(invitation.email) && !teamMemberInviteEmails.has(invitation.email),
  );

  const invites =
    usersToInvite.length > 0
      ? await db.transaction(async (tx) => await replaceInvites(tx, team.id, usersToInvite))
      : [];

  await sendInviteEmails({ team, senderName: userName, invites });
};

type NewInvite = Pick<
  typeof estateMemberInvites.$inferInsert,
  "email" | "role" | "isAdmin" | "vendorId"
>;

/** Writes invites in the place of the expired ones these people had. Their emails are lowercase. */
export const replaceInvites = async (
  tx: Tx,
  estateId: number,
  invitations: ReadonlyArray<NewInvite>,
) => {
  await tx.delete(estateMemberInvites).where(
    and(
      eq(estateMemberInvites.estateId, estateId),
      eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
      inArray(
        sql`lower(${estateMemberInvites.email})`,
        invitations.map(({ email }) => email),
      ),
    ),
  );

  return await tx
    .insert(estateMemberInvites)
    .values(
      invitations.map(({ email, role, isAdmin, vendorId }) => ({
        id: generateDatabaseId("member_invite"),
        email,
        estateId,
        role,
        isAdmin,
        vendorId,
        token: nanoid(32),
        expiresAt: getInviteExpiry(),
      })),
    )
    .returning();
};

type SendInviteEmailsOptions = {
  team: Pick<Estate, "id" | "name">;
  senderName: string;
  invites: ReadonlyArray<Pick<typeof estateMemberInvites.$inferSelect, "email" | "token">>;
};

/** Sends the invites once they are saved. */
export const sendInviteEmails = async ({ team, senderName, invites }: SendInviteEmailsOptions) => {
  const results = await Promise.allSettled(
    invites.map(async ({ email, token }) =>
      sendTeamMemberInviteEmail({
        email,
        token,
        team,
        senderName,
      }),
    ),
  );
  const failures = results.filter(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );

  if (failures.length > 0) {
    logger.error(JSON.stringify(failures));

    throw new AppError("EmailDeliveryFailed", {
      message: "Failed to send invite emails to one or more users.",
      userMessage: `Failed to send invites to ${failures.length}/${invites.length} users.`,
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
