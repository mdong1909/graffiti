import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";
import { jobs } from "../jobs/client";
import { assertUserNotDisabled } from "../user/assert-user-not-disabled";
import { findUserByProvidedEmail } from "../user/find-user-by-provided-email";
import { notifyMemberJoined } from "./notify-member-joined";
import { isPendingInvite, takeUpInvite } from "./pending-invite";

export type AcceptTeamInvitationOptions = {
  token: string;
};

/**
 * Accepts an invite for the account that already has its email. `registerFromInvite` is for someone without one.
 */
export const acceptTeamInvitation = async ({ token }: AcceptTeamInvitationOptions) => {
  const teamMemberInvite = await db.query.estateMemberInvites.findFirst({
    where: eq(estateMemberInvites.token, token),
  });

  if (!teamMemberInvite) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (teamMemberInvite.status === EstateMemberInviteStatus.ACCEPTED) {
    return;
  }

  const user = await findUserByProvidedEmail({ email: teamMemberInvite.email });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User must exist to accept a team invitation",
    });
  }

  assertUserNotDisabled(user);

  const { hasJoined } = await db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(estateMemberInvites)
      .where(and(eq(estateMemberInvites.id, teamMemberInvite.id), isPendingInvite()))
      .for("update");

    if (!invite) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Invite not found, used or expired",
      });
    }

    return await takeUpInvite(tx, {
      invite,
      userId: user.id,
    });
  });

  if (hasJoined) {
    await notifyMemberJoined({
      estateId: teamMemberInvite.estateId,
      memberUserId: user.id,
      jobs,
    });
  }
};
