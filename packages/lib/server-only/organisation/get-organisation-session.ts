import { db } from '@graffiti/db';
import { organisationGroupMembers, organisationMembers } from '@graffiti/db/schema';
import {
  buildTeamAccessCondition,
  buildUserInOrganisationGroupCondition,
} from '@graffiti/lib/server-only/team/team-access';
import { getHighestOrganisationRoleInGroup } from '@graffiti/lib/utils/organisations';
import { extractDerivedTeamSettings, getHighestTeamRoleInGroup } from '@graffiti/lib/utils/teams';
import { and, eq, exists } from 'drizzle-orm';

import type { TGetOrganisationSessionResponse } from '../../types/organisation/organisation-session';

/**
 * Every organisation the user belongs to, with the teams in it they can reach.
 */
export const getOrganisationSession = async ({
  userId,
}: {
  userId: number;
}): Promise<TGetOrganisationSessionResponse> => {
  const organisations = await db.query.organisations.findMany({
    where: (organisation) =>
      exists(
        db
          .select({ id: organisationMembers.id })
          .from(organisationMembers)
          .where(and(eq(organisationMembers.organisationId, organisation.id), eq(organisationMembers.userId, userId))),
      ),
    with: {
      organisationClaim: true,
      organisationGlobalSettings: true,
      groups: {
        where: (group) =>
          exists(
            db
              .select({ id: organisationGroupMembers.id })
              .from(organisationGroupMembers)
              .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
              .where(and(eq(organisationGroupMembers.groupId, group.id), eq(organisationMembers.userId, userId))),
          ),
      },
      teams: {
        where: (team) => buildTeamAccessCondition(team, { teamId: undefined, userId }),
        with: {
          teamGlobalSettings: true,
          teamEmail: {
            columns: {
              email: true,
            },
          },
          teamGroups: {
            where: (teamGroup) => buildUserInOrganisationGroupCondition(teamGroup.organisationGroupId, userId),
            with: {
              organisationGroup: true,
            },
          },
        },
      },
    },
  });

  return organisations.map((organisation) => {
    const { organisationGlobalSettings } = organisation;

    return {
      ...organisation,
      teams: organisation.teams.map((team) => {
        const derivedSettings = extractDerivedTeamSettings(organisationGlobalSettings, team.teamGlobalSettings);

        return {
          ...team,
          currentTeamRole: getHighestTeamRoleInGroup(team.teamGroups),
          preferences: {
            aiFeaturesEnabled: derivedSettings.aiFeaturesEnabled,
          },
        };
      }),
      currentOrganisationRole: getHighestOrganisationRoleInGroup(organisation.groups),
    };
  });
};
