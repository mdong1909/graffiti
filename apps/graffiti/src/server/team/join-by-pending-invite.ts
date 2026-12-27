import { and, desc } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";
import { jobs } from "../jobs/client";
import { notifyMemberJoined } from "./notify-member-joined";
import { isInviteForEmail, isPendingInvite, takeUpInvite } from "./pending-invite";

/**
 * Whether an account may be created for this email: someone invited exactly it, and the invite can still be used.
 */
export const hasPendingInvite = async ({ email }: { email: string }) => {
  const invite = await db.query.estateMemberInvites.findFirst({
    where: and(isInviteForEmail(email), isPendingInvite()),
    columns: {
      id: true,
    },
  });

  return invite !== undefined;
};

type JoinByPendingInviteOptions = {
  userId: number;

  /**
   * An address the user has proved is theirs. The invite is found by it alone, without its token.
   */
  verifiedEmail: string;
};

/**
 * Uses the pending invite for the user's email, if there is one, and says whether there was.
 */
export const joinByPendingInvite = async ({
  userId,
  verifiedEmail,
}: JoinByPendingInviteOptions) => {
  const joined = await db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(estateMemberInvites)
      .where(and(isInviteForEmail(verifiedEmail), isPendingInvite()))
      .orderBy(desc(estateMemberInvites.createdAt))
      .limit(1)
      .for("update");

    if (!invite) {
      return null;
    }

    const { hasJoined } = await takeUpInvite(tx, {
      invite,
      userId,
    });

    return {
      estateId: invite.estateId,
      hasJoined,
    };
  });

  if (!joined) {
    return false;
  }

  if (joined.hasJoined) {
    await notifyMemberJoined({
      estateId: joined.estateId,
      memberUserId: userId,
      jobs,
    });
  }

  return true;
};
