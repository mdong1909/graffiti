import { db } from '@graffiti/db';
import { teamClaims, teams } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';

/**
 * The team's claim, with no access check: callers either checked access already or act for the system.
 */
export const getTeamClaim = async ({ teamId }: { teamId: number }) => {
  const [teamClaim] = await db
    .select({ claim: teamClaims })
    .from(teamClaims)
    .innerJoin(teams, eq(teams.teamClaimId, teamClaims.id))
    .where(eq(teams.id, teamId))
    .limit(1);

  if (!teamClaim) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return teamClaim.claim;
};
