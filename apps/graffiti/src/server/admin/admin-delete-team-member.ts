import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";
import { endMemberships } from "../team/end-memberships";

type AdminDeleteTeamMemberOptions = {
  teamId: number;
  memberId: string;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Ends a member's membership as an admin. The owner's cannot end until ownership is transferred.
 */
export const adminDeleteTeamMember = async ({
  teamId,
  memberId,
  requestMetadata,
}: AdminDeleteTeamMemberOptions) => {
  const member = await db.query.teamMembers.findFirst({
    where: and(
      eq(teamMembers.id, memberId),
      eq(teamMembers.teamId, teamId),
      isActiveMember(teamMembers),
    ),
    columns: {
      userId: true,
    },
  });

  if (!member) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Member not found in this team",
    });
  }

  await endMemberships({
    userIds: [member.userId],
    requestMetadata,
  });
};
