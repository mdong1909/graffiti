import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMemberInvites } from "../../../db/schema/index";

type DeclineTeamMemberInviteOptions = {
  token: string;
};

/**
 * Marks the invite with this token declined. Anyone holding the token may, signed in or not.
 */
export const declineTeamMemberInvite = async ({ token }: DeclineTeamMemberInviteOptions) => {
  const teamMemberInvite = await db.query.teamMemberInvites.findFirst({
    where: eq(teamMemberInvites.token, token),
  });

  if (!teamMemberInvite) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  await db
    .update(teamMemberInvites)
    .set({
      status: TeamMemberInviteStatus.DECLINED,
    })
    .where(eq(teamMemberInvites.id, teamMemberInvite.id));
};
