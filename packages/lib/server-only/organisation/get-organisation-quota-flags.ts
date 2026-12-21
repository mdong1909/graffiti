import { db } from '@graffiti/db';
import { organisationMonthlyStats } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { currentMonthlyPeriod } from '../../universal/monthly-period';
import { computeQuotaFlags } from '../rate-limit/compute-quota-flags';
import { buildOrganisationAccessCondition } from './organisation-access';

type GetOrganisationQuotaFlagsOptions = {
  userId: number;
  organisationId: string;
};

/**
 * Whether the organisation's monthly quotas are exceeded or nearly so, as booleans only: usage counts and caps
 * never reach the client.
 */
export const getOrganisationQuotaFlags = async ({ userId, organisationId }: GetOrganisationQuotaFlagsOptions) => {
  // Any member of the organisation may view quota usage flags.
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) => buildOrganisationAccessCondition(organisation, { organisationId, userId }),
    with: {
      organisationClaim: true,
      monthlyStats: {
        where: eq(organisationMonthlyStats.period, currentMonthlyPeriod()),
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation not found',
    });
  }

  return computeQuotaFlags({
    quotas: {
      documentQuota: organisation.organisationClaim.documentQuota,
      emailQuota: organisation.organisationClaim.emailQuota,
      apiQuota: organisation.organisationClaim.apiQuota,
    },
    usage: organisation.monthlyStats[0] ?? undefined,
  });
};
