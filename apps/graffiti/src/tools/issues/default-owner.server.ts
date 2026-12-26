import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, inArray, ne, notInArray, or, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { issues, teamGlobalSettings, teamMembers, teams } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { tellOfInherited } from "./tell.server";

/**
 * Who gets an issue nobody was picked for: the member in the estate's settings, or while there is none, the agent who
 * has been a member the longest. Without agents it is the estate's owner, whose account can't be switched off.
 */
export const findDefaultOwner = async (
  tx: Pick<Tx, "select">,
  teamId: number,
  leavingUserIds: ReadonlyArray<number> = [],
) => {
  const [member] = await tx
    .select({
      userId: teamMembers.userId,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .innerJoin(teamGlobalSettings, eq(teamGlobalSettings.id, teams.teamGlobalSettingsId))
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        or(
          eq(teamMembers.userId, teamGlobalSettings.issueOwnerId),
          eq(teamMembers.role, TeamMemberRole.AGENT),
        ),
        isActiveMember(teamMembers),
        notInArray(teamMembers.userId, [...leavingUserIds]),
      ),
    )
    .orderBy(
      sql`(${teamGlobalSettings.issueOwnerId} is not distinct from ${teamMembers.userId}) desc`,
      asc(teamMembers.createdAt),
      asc(teamMembers.userId),
    )
    .limit(1);

  if (member) {
    return member.userId;
  }

  const [team] = await tx
    .select({
      userId: teams.ownerUserId,
    })
    .from(teams)
    .where(eq(teams.id, teamId));

  return team.userId;
};

/** Gives the unfinished issues of people who are leaving to whoever gets new ones. Hold the team's lock. */
export const moveOpenIssues = async (
  tx: Tx,
  { teamId, userIds }: { teamId: number; userIds: Array<number> },
) => {
  const moved = await tx
    .update(issues)
    .set({
      ownerId: await findDefaultOwner(tx, teamId, userIds),
    })
    .where(
      and(eq(issues.teamId, teamId), inArray(issues.ownerId, userIds), ne(issues.status, "DONE")),
    )
    .returning();

  await tellOfInherited(tx, moved);
};
