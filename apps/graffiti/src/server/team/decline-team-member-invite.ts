import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";

type DeclineTeamMemberInviteOptions = {
  token: string;
};

/**
 * Marks the invite with this token declined, unless it was already accepted. Anyone holding the token may, signed in
 * or not.
 */
export const declineTeamMemberInvite = async ({ token }: DeclineTeamMemberInviteOptions) => {
  const teamMemberInvite = await db.query.estateMemberInvites.findFirst({
    where: eq(estateMemberInvites.token, token),
  });

  if (!teamMemberInvite) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  await db
    .update(estateMemberInvites)
    .set({
      status: EstateMemberInviteStatus.DECLINED,
    })
    .where(
      and(
        eq(estateMemberInvites.id, teamMemberInvite.id),
        eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
      ),
    );
};
