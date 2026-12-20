import { db } from '@graffiti/db';
import type { TeamGroup } from '@graffiti/db/types';

import { buildUserInOrganisationGroupCondition } from './team-access';

export type GetUserTeamIdsOptions = {
  userId: number;
};

/**
 * Pre-resolve all team groups a user has access to via their organisation group memberships,
 * keyed by team ID.
 *
 * This is significantly cheaper than joining team groups inline in a relational query
 * because it avoids deep EXISTS subqueries and redundant LEFT JOINs per row.
 */
export const getUserTeamGroups = async ({ userId }: GetUserTeamIdsOptions): Promise<Map<number, Array<TeamGroup>>> => {
  const teamGroups = await db.query.teamGroups.findMany({
    where: (teamGroup) => buildUserInOrganisationGroupCondition(teamGroup.organisationGroupId, userId),
  });

  const map = new Map<number, Array<TeamGroup>>();

  for (const tg of teamGroups) {
    const existing = map.get(tg.teamId);

    if (existing) {
      existing.push(tg);
    } else {
      map.set(tg.teamId, [tg]);
    }
  }

  return map;
};
