import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray, or } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes, sessions, teamMembers, teams, users } from "../../../db/schema/index";
import { jobs } from "../jobs/client";
import { isActiveMember } from "./active-member";

/**
 * Ends people's memberships: their accounts are switched off and signed out, and their rows stay. What they
 * finished keeps their name. Their drafts, templates and documents still out for signing go to the owner, because
 * nobody can sign a document whose sender is switched off.
 */
export const endMemberships = async ({ userIds }: { userIds: Array<number> }) => {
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
      await tx
        .update(envelopes)
        .set({
          userId: team.ownerUserId,
        })
        .where(
          and(
            inArray(envelopes.userId, userIds),
            eq(envelopes.teamId, team.id),
            inArray(envelopes.status, [DocumentStatus.DRAFT, DocumentStatus.PENDING]),
          ),
        );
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
