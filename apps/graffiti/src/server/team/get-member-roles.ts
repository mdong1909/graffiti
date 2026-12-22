import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

type GetMemberRolesOptions = {
  teamId: number;
  reference:
    | {
        type: "User";
        id: number;
      }
    | {
        type: "Member";
        id: string;
      };
};

/**
 * Returns the team role of a member or user of a team.
 */
export const getMemberRoles = async ({ teamId, reference }: GetMemberRolesOptions) => {
  // A loosely typed caller can pass undefined, which would otherwise drop the team filter.
  if (teamId === undefined) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const member = await db.query.teamMembers.findFirst({
    where: and(
      eq(teamMembers.teamId, teamId),
      reference.type === "User"
        ? eq(teamMembers.userId, reference.id)
        : eq(teamMembers.id, reference.id),
      isActiveMember(teamMembers),
    ),
    columns: {
      role: true,
    },
  });

  if (!member) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Roles not found",
    });
  }

  return {
    teamRole: member.role,
  };
};
