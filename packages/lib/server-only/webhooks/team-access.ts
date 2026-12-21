import { and, eq, exists, inArray } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { db } from '@graffiti/db';
import type { TeamMemberRole } from '@graffiti/db/enums';
import { organisationGroupMembers, organisationMembers, teamGroups, teams, webhooks } from '@graffiti/db/schema';

type TeamAccessOptions = {
  /**
   * A team id, or a team id column of the outer query (the webhook's own team).
   */
  teamId: number | AnyPgColumn;
  userId: number;
  roles?: Array<TeamMemberRole>;
};

/**
 * Matches the team when the user belongs to it through a group, optionally with one of the given team roles.
 */
const buildTeamAccessCondition = ({ teamId, userId, roles }: TeamAccessOptions) => {
  return and(
    eq(teams.id, teamId),
    exists(
      db
        .select({ id: teamGroups.id })
        .from(teamGroups)
        .innerJoin(organisationGroupMembers, eq(organisationGroupMembers.groupId, teamGroups.organisationGroupId))
        .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
        .where(
          and(
            eq(teamGroups.teamId, teams.id),
            eq(organisationMembers.userId, userId),
            roles ? inArray(teamGroups.teamRole, roles) : undefined,
          ),
        ),
    ),
  );
};

export const findTeamWithAccess = async (options: TeamAccessOptions) => {
  const [team] = await db.select().from(teams).where(buildTeamAccessCondition(options)).limit(1);

  return team ?? null;
};

/**
 * Matches a webhook whose own team the user can access, for use inside a webhook `where`.
 *
 * Inside a relational query (`db.query.webhooks`) pass the `teamId` column from the `where` callback, because the
 * top-level `webhooks` table is aliased there and a subquery cannot reach it.
 */
export const buildWebhookTeamAccessCondition = (
  options: TeamAccessOptions,
  webhookTeamId: AnyPgColumn = webhooks.teamId,
) => {
  return exists(
    db
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.id, webhookTeamId), buildTeamAccessCondition(options))),
  );
};
