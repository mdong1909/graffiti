import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes, users } from "../../../db/schema/index";
import { deleteTeamData } from "../team/delete-team-data";

export type DeleteUserOptions = {
  id: number;
};

export const deleteUser = async ({ id }: DeleteUserOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    with: {
      ownedTeams: true,
      teamMembers: {
        with: {
          team: {
            columns: {
              id: true,
              ownerUserId: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `User with ID ${id} not found`,
    });
  }

  // Teams the user owns are torn down fully. Left to the cascade from the user row, they would leave their
  // settings and SSO accounts behind.
  for (const team of user.ownedTeams) {
    await deleteTeamData({ team });
  }

  // In teams the user only belongs to, their envelopes go to the team owner.
  await Promise.all(
    user.teamMembers
      .filter((member) => member.team.ownerUserId !== user.id)
      .map(async (member) =>
        db
          .update(envelopes)
          .set({
            userId: member.team.ownerUserId,
          })
          .where(and(eq(envelopes.userId, user.id), eq(envelopes.teamId, member.team.id))),
      ),
  );

  const [deletedUser] = await db.delete(users).where(eq(users.id, user.id)).returning();

  return deletedUser;
};
