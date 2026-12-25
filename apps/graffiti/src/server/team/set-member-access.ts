import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, teams } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

type SetMemberAccessOptions = {
  teamId: number;
  member: { memberId: string } | { userId: number };
  access: MemberAccess;
};

/**
 * Changes a member's role, and whether they are an admin. The owner always is, which is what keeps at least one. The caller checks who
 * may ask.
 */
export const setMemberAccess = async ({
  teamId,
  member,
  access: { role, isAdmin },
}: SetMemberAccessOptions) => {
  await db.transaction(async (tx) => {
    // Transferring ownership takes this lock too, so nobody becomes the owner between the check and the update.
    const [team] = await tx
      .select({
        ownerUserId: teams.ownerUserId,
      })
      .from(teams)
      .where(eq(teams.id, teamId))
      .for("update");

    const [current] = await tx
      .select({
        id: teamMembers.id,
        userId: teamMembers.userId,
        role: teamMembers.role,
        isAdmin: teamMembers.isAdmin,
      })
      .from(teamMembers)
      .where(
        and(
          eq(teamMembers.teamId, teamId),
          "memberId" in member
            ? eq(teamMembers.id, member.memberId)
            : eq(teamMembers.userId, member.userId),
          isActiveMember(teamMembers),
        ),
      )
      .for("update");

    if (!team || !current) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Team member does not exist",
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
      .update(teamMembers)
      .set({
        role,
        isAdmin,
      })
      .where(eq(teamMembers.id, current.id));
  });
};
