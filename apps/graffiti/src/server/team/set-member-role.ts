import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, teams } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

type SetMemberRoleOptions = {
  teamId: number;
  member: { memberId: string } | { userId: number };
  role: TeamMemberRole;
};

/**
 * Changes a member's role. The owner's never changes, which is what keeps at least one admin. The caller checks who
 * may ask.
 */
export const setMemberRole = async ({ teamId, member, role }: SetMemberRoleOptions) => {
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

    if (current.role === role) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "User already has this role",
      });
    }

    if (current.userId === team.ownerUserId) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "The owner must stay an admin. Transfer ownership first.",
      });
    }

    await tx
      .update(teamMembers)
      .set({
        role,
      })
      .where(eq(teamMembers.id, current.id));
  });
};
