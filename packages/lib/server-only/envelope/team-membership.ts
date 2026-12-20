import { db } from '@graffiti/db';
import { organisationGroupMembers, organisationMembers, teamGroups, teams } from '@graffiti/db/schema';
import { eq, inArray } from 'drizzle-orm';

/**
 * Condition matching the teams the user belongs to through an organisation group.
 *
 * Uncorrelated so it works in both `db.select()` and `db.query` where clauses.
 */
export const isTeamMemberCondition = (userId: number) =>
  inArray(
    teams.id,
    db
      .select({ teamId: teamGroups.teamId })
      .from(teamGroups)
      .innerJoin(organisationGroupMembers, eq(organisationGroupMembers.groupId, teamGroups.organisationGroupId))
      .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
      .where(eq(organisationMembers.userId, userId)),
  );
