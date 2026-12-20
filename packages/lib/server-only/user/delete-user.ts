import { db } from '@graffiti/db';
import { envelopes, users } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { deleteOrganisation } from '../organisation/delete-organisation';

export type DeleteUserOptions = {
  id: number;
};

export const deleteUser = async ({ id }: DeleteUserOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    with: {
      ownedOrganisations: {
        with: {
          teams: {
            columns: {
              id: true,
            },
          },
        },
      },
      organisationMember: {
        with: {
          organisation: {
            with: {
              teams: {
                columns: {
                  id: true,
                },
              },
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

  // Get team IDs from organisations the user is a member of (but not owner).
  const memberTeams = user.organisationMember
    .filter((member) => member.organisation.ownerUserId !== user.id)
    .flatMap((member) =>
      member.organisation.teams.map((team) => ({
        teamId: team.id,
        orgOwnerId: member.organisation.ownerUserId,
      })),
    );

  // For organisations the user owns - fully tear them down (orphan envelopes,
  // delete the organisation). Without this the organisations would only cascade
  // away when the user row is deleted, leaving their account rows behind.
  for (const organisation of user.ownedOrganisations) {
    await deleteOrganisation({ organisation });
  }

  // For teams where user is a member (not owner) - transfer envelopes to team owner.
  await Promise.all(
    memberTeams.map(async ({ teamId, orgOwnerId }) => {
      return db
        .update(envelopes)
        .set({
          userId: orgOwnerId,
        })
        .where(and(eq(envelopes.userId, user.id), eq(envelopes.teamId, teamId)));
    }),
  );

  const [deletedUser] = await db.delete(users).where(eq(users.id, user.id)).returning();

  return deletedUser;
};
