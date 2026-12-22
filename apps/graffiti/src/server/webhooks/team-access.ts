import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq, exists, inArray } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import { teamMembers, teams, webhooks } from "../../../db/schema/index";

type TeamAccessOptions = {
  /**
   * A team id, or a team id column of the outer query (the webhook's own team).
   */
  teamId: number | AnyPgColumn;
  userId: number;
  roles?: Array<TeamMemberRole>;
};

/**
 * Matches the team when the user is a member of it, optionally with one of the given team roles.
 */
const buildTeamAccessCondition = ({ teamId, userId, roles }: TeamAccessOptions) => {
  return and(
    eq(teams.id, teamId),
    exists(
      db
        .select({ id: teamMembers.id })
        .from(teamMembers)
        .where(
          and(
            eq(teamMembers.teamId, teams.id),
            eq(teamMembers.userId, userId),
            roles ? inArray(teamMembers.role, roles) : undefined,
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
