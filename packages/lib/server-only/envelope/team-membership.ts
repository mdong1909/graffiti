import { db } from "@graffiti/db";
import { teamMembers, teams } from "@graffiti/db/schema";
import { eq, inArray } from "drizzle-orm";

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
      .where(eq(teamMembers.userId, userId)),
  );
