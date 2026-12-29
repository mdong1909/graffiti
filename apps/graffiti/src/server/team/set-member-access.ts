import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers, estates } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

type SetMemberAccessOptions = {
  estateId: number;
  member: { memberId: string } | { userId: number };
  access: MemberAccess;
};

/**
 * Changes a member's role, and whether they are an admin. The owner always is, which is what keeps at least one. The caller checks who
 * may ask.
 */
export const setMemberAccess = async ({
  estateId,
  member,
  access: { role, isAdmin },
}: SetMemberAccessOptions) => {
  await db.transaction(async (tx) => {
    // Transferring ownership takes this lock too, so nobody becomes the owner between the check and the update.
    const [team] = await tx
      .select({
        ownerUserId: estates.ownerUserId,
      })
      .from(estates)
      .where(eq(estates.id, estateId))
      .for("update");

    const [current] = await tx
      .select({
        id: estateMembers.id,
        userId: estateMembers.userId,
        role: estateMembers.role,
        isAdmin: estateMembers.isAdmin,
        vendorId: estateMembers.vendorId,
      })
      .from(estateMembers)
      .where(
        and(
          eq(estateMembers.estateId, estateId),
          "memberId" in member
            ? eq(estateMembers.id, member.memberId)
            : eq(estateMembers.userId, member.userId),
          isActiveMember(estateMembers),
        ),
      )
      .for("update");

    if (!team || !current) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Team member does not exist",
      });
    }

    if (current.vendorId !== null) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "A contractor's access can't be changed to a role in the estate",
      });
    }

    if (current.role === role && current.isAdmin === isAdmin) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "User already has this role",
      });
    }

    if (current.userId === team.ownerUserId && !isAdmin) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "The owner must stay an admin. Transfer ownership first.",
      });
    }

    await tx
      .update(estateMembers)
      .set({
        role,
        isAdmin,
      })
      .where(eq(estateMembers.id, current.id));
  });
};
