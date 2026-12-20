import { prisma } from '@documenso/prisma';

import { UNLIMITED_PLAN_LIMITS } from './constants';
import { ERROR_CODES } from './errors';
import type { TLimitsResponseSchema } from './schema';

export type GetServerLimitsOptions = {
  userId: number;
  teamId: number;
};

export const getServerLimits = async ({ userId, teamId }: GetServerLimitsOptions): Promise<TLimitsResponseSchema> => {
  const organisation = await prisma.organisation.findFirst({
    where: {
      teams: {
        some: {
          id: teamId,
        },
      },
      members: {
        some: {
          userId,
        },
      },
    },
    include: {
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
