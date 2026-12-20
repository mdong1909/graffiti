import { db } from '@graffiti/db';
import { TeamMemberRole } from '@graffiti/db/enums';
import { TeamSchema } from '@graffiti/db/zod';
import { z } from 'zod';

import { getHighestTeamRoleInGroup } from '../../utils/teams';
import { buildTeamAccessCondition, buildUserInOrganisationGroupCondition } from './team-access';

export type GetTeamsOptions = {
  userId: number;

  /**
   * If teamId is undefined we get all teams the user belongs to.
   */
  teamId?: number;
};

export const ZGetTeamsResponseSchema = TeamSchema.extend({
  currentTeamRole: z.nativeEnum(TeamMemberRole),
}).array();

export type TGetTeamsResponse = z.infer<typeof ZGetTeamsResponseSchema>;

export const getTeams = async ({ userId, teamId }: GetTeamsOptions): Promise<TGetTeamsResponse> => {
  const teams = await db.query.teams.findMany({
    where: (team) => buildTeamAccessCondition(team, { teamId, userId }),
    with: {
      teamGroups: {
        where: (teamGroup) => buildUserInOrganisationGroupCondition(teamGroup.organisationGroupId, userId),
      },
    },
  });

  return teams.map((team) => ({
    ...team,
    currentTeamRole: getHighestTeamRoleInGroup(team.teamGroups),
  }));
};
