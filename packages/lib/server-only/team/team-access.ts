import { db } from '@graffiti/db';
import type { TeamMemberRole } from '@graffiti/db/enums';
import { organisationGroupMembers, organisationMembers, teamGroups } from '@graffiti/db/schema';
import type { AnyColumn } from 'drizzle-orm';
import { and, eq, exists, inArray } from 'drizzle-orm';

type TeamAccessOptions = {
  teamId: number | undefined;
  userId: number;
  roles?: Array<TeamMemberRole>;
};

/**
 * Drizzle counterpart of `buildTeamWhereQuery`. Pass the team table, or the aliased table a
 * relational query hands to its `where` callback. The outer column only appears on the left of
 * `inArray`, because aliased columns lose their alias when nested inside a subquery.
 */
export const buildTeamAccessCondition = (team: { id: AnyColumn }, { teamId, userId, roles }: TeamAccessOptions) => {
  return and(
    teamId === undefined ? undefined : eq(team.id, teamId),
    inArray(
      team.id,
      db
        .select({ id: teamGroups.teamId })
        .from(teamGroups)
        .where(
          and(
            roles ? inArray(teamGroups.teamRole, roles) : undefined,
            buildUserInOrganisationGroupCondition(teamGroups.organisationGroupId, userId),
          ),
        ),
    ),
  );
};

/**
 * Whether the user is a member of the organisation group referenced by `organisationGroupId`.
 */
export const buildUserInOrganisationGroupCondition = (organisationGroupId: AnyColumn, userId: number) => {
  return exists(
    db
      .select({ id: organisationGroupMembers.id })
      .from(organisationGroupMembers)
      .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
      .where(and(eq(organisationGroupMembers.groupId, organisationGroupId), eq(organisationMembers.userId, userId))),
  );
};

/**
 * Whether the organisation member belongs to the team through any of the team's groups.
 */
export const isOrganisationMemberInTeam = (organisationMemberId: AnyColumn, teamId: number) => {
  return inArray(
    organisationMemberId,
    db
      .select({ id: organisationGroupMembers.organisationMemberId })
      .from(organisationGroupMembers)
      .innerJoin(teamGroups, eq(teamGroups.organisationGroupId, organisationGroupMembers.groupId))
      .where(eq(teamGroups.teamId, teamId)),
  );
};
