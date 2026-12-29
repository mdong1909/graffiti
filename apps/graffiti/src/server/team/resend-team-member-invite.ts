import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";
import { stopSharingWithVendor } from "../../tools/issues/stop-sharing-with-vendor.server";
import { hasContractors } from "../../tools/vendors/contractor-vendors.server";
import { lockVendorAccess } from "../../tools/vendors/lock-vendor-access.server";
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

  estateId: number;

  invitationId: string;
};

/**
 * Sends a pending or expired invite again with a new link that works for another week, and stops the old link. For
 * someone who may manage people in the team.
 */
export const resendTeamMemberInvite = async ({
  userId,
  userName,
  estateId,
  invitationId,
}: ResendTeamMemberInviteOptions): Promise<void> => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "people.manage",
      }),
    with: {
      invites: {
        where: and(
          eq(estateMemberInvites.id, invitationId),
          eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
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

  const { vendorId } = invitation;

  const [renewedInvitation] = await db.transaction(async (tx) => {
    if (vendorId !== null) {
      await lockVendorAccess(tx, team.id, vendorId);

      // Once the last invite has expired nobody had access, so what was shared isn't for whoever comes now.
      if (!(await hasContractors(tx, { estateId: team.id, vendorId }))) {
        await stopSharingWithVendor(tx, { estateId: team.id, vendorId, userId });
      }
    }

    return await tx
      .update(estateMemberInvites)
      .set({
        token: nanoid(32),
        expiresAt: getInviteExpiry(),
        resentAt: new Date(),
      })
      .where(
        and(
          eq(estateMemberInvites.id, invitation.id),
          eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
        ),
      )
      .returning();
  });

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
