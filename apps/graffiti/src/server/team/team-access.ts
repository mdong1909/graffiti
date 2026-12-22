import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { AnyColumn } from "drizzle-orm";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

type TeamAccessOptions = {
  teamId: number | undefined;
  userId: number;
  roles?: Array<TeamMemberRole>;
};

/**
 * Limits a team query to the teams the user is a member of, optionally with one of `roles`. Pass
 * the team table, or the aliased table a relational query hands to its `where` callback. The outer
 * column only appears on the left of `inArray`, because aliased columns lose their alias when
 * nested inside a subquery.
 */
export const buildTeamAccessCondition = (
  team: { id: AnyColumn },
  { teamId, userId, roles }: TeamAccessOptions,
) => {
  return and(
    teamId === undefined ? undefined : eq(team.id, teamId),
    inArray(
      team.id,
      db
        .select({ id: teamMembers.teamId })
        .from(teamMembers)
        .where(
          and(
            eq(teamMembers.userId, userId),
            isActiveMember(teamMembers),
            roles ? inArray(teamMembers.role, roles) : undefined,
          ),
        ),
    ),
  );
};
