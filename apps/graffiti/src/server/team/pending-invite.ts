import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, gt, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { envelopes, estateMemberInvites, estateMembers } from "../../../db/schema/index";
import { linkRecipientsToAccounts } from "../../tools/esignature/signing/link-recipients.server";
import { tellOfJoining } from "./tell-admins";

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export const getInviteExpiry = (now = new Date()) => new Date(now.getTime() + INVITE_LIFETIME_MS);

/**
 * Matches the invites that can still be used: not accepted, declined or expired.
 */
export const isPendingInvite = (now = new Date()) =>
  and(
    eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
    gt(estateMemberInvites.expiresAt, now),
  );

export const isInviteForEmail = (email: string) =>
  eq(sql`lower(${estateMemberInvites.email})`, email.toLowerCase());

type TakeUpInviteOptions = {
  invite: Pick<
    typeof estateMemberInvites.$inferSelect,
    "email" | "estateId" | "role" | "isAdmin" | "vendorId"
  >;
  userId: number;
};

/**
 * Makes the user a member with the invite's role and spends every pending invite the team sent them. The caller
 * must hold the invite's row lock, so that two people cannot use one invite.
 */
export const takeUpInvite = async (tx: Tx, { invite, userId }: TakeUpInviteOptions) => {
  const [existingMember] = await tx
    .select({
      endedAt: estateMembers.endedAt,
    })
    .from(estateMembers)
    .where(and(eq(estateMembers.userId, userId), eq(estateMembers.estateId, invite.estateId)));

  if (existingMember?.endedAt) {
    throw new AppError("ACCOUNT_DISABLED", {
      message: "This person's membership has ended",
      statusCode: 403,
    });
  }

  if (!existingMember) {
    await tx.insert(estateMembers).values({
      id: generateDatabaseId("member"),
      userId,
      estateId: invite.estateId,
      role: invite.role,
      isAdmin: invite.isAdmin,
      vendorId: invite.vendorId,
    });
    await tellOfJoining(tx, {
      estateId: invite.estateId,
      userId,
    });
  }

  await tx
    .update(estateMemberInvites)
    .set({
      status: EstateMemberInviteStatus.ACCEPTED,
    })
    .where(
      and(
        eq(estateMemberInvites.estateId, invite.estateId),
        eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
        isInviteForEmail(invite.email),
      ),
    );

  await linkRecipientsToAccounts(tx, eq(envelopes.estateId, invite.estateId));

  return {
    hasJoined: !existingMember,
  };
};
