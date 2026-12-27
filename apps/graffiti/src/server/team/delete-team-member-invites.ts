import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMemberInvites } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

type DeleteTeamMemberInvitesOptions = {
  userId: number;
  estateId: number;
  invitationIds: Array<string>;
};

/**
 * Deletes invites of the team.
 */
export const deleteTeamMemberInvites = async ({
  userId,
  estateId,
  invitationIds,
}: DeleteTeamMemberInvitesOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "people.manage",
      }),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  await db
    .delete(estateMemberInvites)
    .where(
      and(
        inArray(estateMemberInvites.id, invitationIds),
        eq(estateMemberInvites.estateId, team.id),
      ),
    );
};
