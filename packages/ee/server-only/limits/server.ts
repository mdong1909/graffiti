import { db } from '@graffiti/db';
import { organisationMembers, teams } from '@graffiti/db/schema';
import { and, eq, exists } from 'drizzle-orm';

import { UNLIMITED_PLAN_LIMITS } from './constants';
import { ERROR_CODES } from './errors';
import type { TLimitsResponseSchema } from './schema';

export type GetServerLimitsOptions = {
  userId: number;
  teamId: number;
};

export const getServerLimits = async ({ userId, teamId }: GetServerLimitsOptions): Promise<TLimitsResponseSchema> => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      and(
        exists(
          db
            .select({ id: teams.id })
            .from(teams)
            .where(and(eq(teams.organisationId, organisation.id), eq(teams.id, teamId))),
        ),
        exists(
          db
            .select({ id: organisationMembers.id })
            .from(organisationMembers)
            .where(
              and(eq(organisationMembers.organisationId, organisation.id), eq(organisationMembers.userId, userId)),
            ),
        ),
      ),
    with: {
      organisationClaim: true,
    },
  });

  if (!organisation) {
    throw new Error(ERROR_CODES.USER_FETCH_FAILED);
  }

  return {
    quota: UNLIMITED_PLAN_LIMITS,
    remaining: UNLIMITED_PLAN_LIMITS,
    maximumEnvelopeItemCount: organisation.organisationClaim.envelopeItemCount,
    maximumEnvelopeContentCount: organisation.organisationClaim.envelopeContentCount,
    maximumEnvelopeContentImageCount: organisation.organisationClaim.envelopeContentImageCount,
  };
};
