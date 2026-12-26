import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, gt, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { envelopes, teamMemberInvites, teamMembers } from "../../../db/schema/index";
import { linkRecipientsToAccounts } from "../../tools/esignature/signing/link-recipients.server";
import { tellOfJoining } from "./tell-admins";

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export const getInviteExpiry = (now = new Date()) => new Date(now.getTime() + INVITE_LIFETIME_MS);

/**
 * Matches the invites that can still be used: not accepted, declined or expired.
 */
export const isPendingInvite = (now = new Date()) =>
  and(
    eq(teamMemberInvites.status, TeamMemberInviteStatus.PENDING),
    gt(teamMemberInvites.expiresAt, now),
  );

export const isInviteForEmail = (email: string) =>
  eq(sql`lower(${teamMemberInvites.email})`, email.toLowerCase());

type TakeUpInviteOptions = {
  invite: Pick<typeof teamMemberInvites.$inferSelect, "email" | "teamId" | "role" | "isAdmin">;
  userId: number;
};

/**
 * Makes the user a member with the invite's role and spends every pending invite the team sent them. The caller
 * must hold the invite's row lock, so that two people cannot use one invite.
 */
export const takeUpInvite = async (tx: Tx, { invite, userId }: TakeUpInviteOptions) => {
  const [existingMember] = await tx
    .select({
      endedAt: teamMembers.endedAt,
    })
    .from(teamMembers)
    .where(and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, invite.teamId)));

  if (existingMember?.endedAt) {
    throw new AppError("ACCOUNT_DISABLED", {
      message: "This person's membership has ended",
      statusCode: 403,
    });
  }

  if (!existingMember) {
    await tx.insert(teamMembers).values({
      id: generateDatabaseId("member"),
      userId,
      teamId: invite.teamId,
      role: invite.role,
      isAdmin: invite.isAdmin,
    });
    await tellOfJoining(tx, {
      teamId: invite.teamId,
      userId,
    });
  }

  await tx
    .update(teamMemberInvites)
    .set({
      status: TeamMemberInviteStatus.ACCEPTED,
    })
    .where(
      and(
        eq(teamMemberInvites.teamId, invite.teamId),
        eq(teamMemberInvites.status, TeamMemberInviteStatus.PENDING),
        isInviteForEmail(invite.email),
      ),
    );

  await linkRecipientsToAccounts(tx, eq(envelopes.teamId, invite.teamId));

  return {
    hasJoined: !existingMember,
  };
};
