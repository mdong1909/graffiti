import { db } from '@graffiti/db';
import { teamProfiles } from '@graffiti/db/schema';
import type { TeamProfile } from '@graffiti/db/types';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { buildTeamAccessCondition } from './team-access';

export type GetTeamPublicProfileOptions = {
  userId: number;
  teamId: number;
};

type GetTeamPublicProfileResponse = {
  profile: TeamProfile;
  url: string | null;
};

export const getTeamPublicProfile = async ({
  userId,
  teamId,
}: GetTeamPublicProfileOptions): Promise<GetTeamPublicProfileResponse> => {
  const team = await db.query.teams.findFirst({
    where: (team) => buildTeamAccessCondition(team, { teamId, userId }),
    with: {
      profile: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  // Lazily initialize a disabled public profile on first access. Membership is
  // already verified by the query above, so this system initialization does not
  // impose the MANAGE_TEAM gate that updateTeamPublicProfile enforces for writes.
  if (!team.profile) {
    await db
      .insert(teamProfiles)
      .values({
        teamId,
        enabled: false,
      })
      .onConflictDoNothing({ target: teamProfiles.teamId });

    const profile = await db.query.teamProfiles.findFirst({
      where: eq(teamProfiles.teamId, teamId),
    });

    if (!profile) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Team profile not found',
      });
    }

    return {
      profile,
      url: team.url,
    };
  }

  return {
    profile: team.profile,
    url: team.url,
  };
};
