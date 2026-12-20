import { db } from '@graffiti/db';
import { organisationClaims, organisations, teams } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';

export const getOrganisationClaim = async ({ organisationId }: { organisationId: string }) => {
  const [organisationClaim] = await db
    .select({ claim: organisationClaims })
    .from(organisationClaims)
    .innerJoin(organisations, eq(organisations.organisationClaimId, organisationClaims.id))
    .where(eq(organisations.id, organisationId))
    .limit(1);

  if (!organisationClaim) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return organisationClaim.claim;
};

export const getOrganisationClaimByTeamId = async ({ teamId }: { teamId: number }) => {
  const [organisationClaim] = await db
    .select({ claim: organisationClaims })
    .from(organisationClaims)
    .innerJoin(organisations, eq(organisations.organisationClaimId, organisationClaims.id))
    .innerJoin(teams, eq(teams.organisationId, organisations.id))
    .where(eq(teams.id, teamId))
    .limit(1);

  if (!organisationClaim) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return organisationClaim.claim;
};
