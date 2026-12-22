import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { teamMembers, teams } from "../../../../db/schema/index";
import { isActiveMember } from "../../../server/team/active-member";

/**
 * Condition matching the teams the user belongs to.
 *
 * Uncorrelated so it works in both `db.select()` and `db.query` where clauses.
 */
export const isTeamMemberCondition = (userId: number) =>
  inArray(
    teams.id,
    db
      .select({ teamId: teamMembers.teamId })
      .from(teamMembers)
      .where(and(eq(teamMembers.userId, userId), isActiveMember(teamMembers))),
  );
