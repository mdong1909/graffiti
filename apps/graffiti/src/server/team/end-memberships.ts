import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { and, inArray, or } from "drizzle-orm";

import { db } from "../../../db/client";
import { sessions, teamMembers, teams, users } from "../../../db/schema/index";
import { moveOpenIssues } from "../../tools/issues/default-owner.server";
import { jobs } from "../jobs/client";
import { isActiveMember } from "./active-member";
import { moveOpenEnvelopes } from "./move-open-envelopes";
import { tellOfLeaving } from "./tell-admins";

type EndMembershipsOptions = {
  userIds: Array<number>;
  /** Who ends them. */
  endedById: number;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Ends people's memberships: their accounts are switched off and signed out, and their rows stay. What they finished
 * keeps their name, and an admin takes over what they had open (`moveOpenEnvelopes`). Their open
 * issues go to whoever gets new ones.
 */
export const endMemberships = async ({
  userIds,
  endedById,
  requestMetadata,
}: EndMembershipsOptions) => {
  if (userIds.length === 0) {
    return;
  }

  const endedMembers = await db.transaction(async (tx) => {
    // The lock keeps ownership from moving to one of these people while their membership ends.
    const affectedTeams = await tx
      .select({
        id: teams.id,
        ownerUserId: teams.ownerUserId,
      })
      .from(teams)
      .where(
        or(
          inArray(teams.ownerUserId, userIds),
          inArray(
            teams.id,
            tx
              .select({ id: teamMembers.teamId })
              .from(teamMembers)
              .where(inArray(teamMembers.userId, userIds)),
          ),
        ),
      )
      .orderBy(teams.id)
      .for("update");

    if (affectedTeams.some((team) => userIds.includes(team.ownerUserId))) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "The owner's account cannot be switched off. Transfer ownership first.",
      });
    }

    for (const team of affectedTeams) {
      await moveOpenEnvelopes(tx, {
        teamId: team.id,
        userIds,
        requestMetadata,
      });
      await moveOpenIssues(tx, {
        teamId: team.id,
        userIds,
      });
    }

    const ended = await tx
      .update(teamMembers)
      .set({
        endedAt: new Date(),
      })
      .where(and(inArray(teamMembers.userId, userIds), isActiveMember(teamMembers)))
      .returning({
        teamId: teamMembers.teamId,
        userId: teamMembers.userId,
      });

    await tx
      .update(users)
      .set({
        banned: true,
      })
      .where(inArray(users.id, userIds));

    for (const { teamId, userId } of ended) {
      await tellOfLeaving(tx, {
        teamId,
        userId,
        endedById,
      });
    }

    await tx.delete(sessions).where(inArray(sessions.userId, userIds));

    return ended;
  });

  for (const { teamId, userId } of endedMembers) {
    await jobs.triggerJob({
      name: "send.team-member-left.email",
      payload: {
        teamId,
        memberUserId: userId,
      },
    });
  }
};
