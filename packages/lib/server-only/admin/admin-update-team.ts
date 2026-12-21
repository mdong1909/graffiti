import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { teamClaims, teams } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobs } from '../../jobs/client';
import type { TAdminTeamData } from '../../types/admin/team';
import { hasTeamLimitsChanged } from '../../universal/team-limit-changes';
import { logger } from '../../utils/logger';

type AdminUpdateTeamOptions = {
  teamId: number;
  data: TAdminTeamData;
  notifyTeam?: boolean;
};

/**
 * Updates a team's details and claims as an admin, and emails its owner when asked to and a limit changed.
 */
export const adminUpdateTeam = async ({ teamId, data, notifyTeam }: AdminUpdateTeamOptions) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    with: {
      teamClaim: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const { name, url, claims, originalSubscriptionClaimId } = data;

  const isLimitsChanged = claims ? hasTeamLimitsChanged(team.teamClaim, claims) : false;

  if (name !== undefined || url !== undefined) {
    await db
      .update(teams)
      .set({
        name,
        url,
      })
      .where(eq(teams.id, teamId));
  }

  if (claims || originalSubscriptionClaimId !== undefined) {
    await db
      .update(teamClaims)
      .set({
        ...claims,
        originalSubscriptionClaimId,
      })
      .where(eq(teamClaims.id, team.teamClaimId));
  }

  if (!notifyTeam) {
    return {
      isNotificationSent: false,
    };
  }

  if (!isLimitsChanged) {
    logger.info({
      msg: 'Skipping team limits updated email, no limits changed',
      teamId,
    });

    return {
      isNotificationSent: false,
    };
  }

  await jobs.triggerJob({
    name: 'send.team-limits-updated.email',
    payload: {
      teamId,
    },
  });

  return {
    isNotificationSent: true,
  };
};
