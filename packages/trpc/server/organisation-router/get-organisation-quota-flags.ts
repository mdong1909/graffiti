import { db } from '@graffiti/db';
import { organisationMonthlyStats } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { computeQuotaFlags } from '@graffiti/lib/server-only/rate-limit/compute-quota-flags';
import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';
import { eq } from 'drizzle-orm';
import { authenticatedProcedure } from '../trpc';
import {
  ZGetOrganisationQuotaFlagsRequestSchema,
  ZGetOrganisationQuotaFlagsResponseSchema,
} from './get-organisation-quota-flags.types';

export const getOrganisationQuotaFlagsRoute = authenticatedProcedure
  .input(ZGetOrganisationQuotaFlagsRequestSchema)
  .output(ZGetOrganisationQuotaFlagsResponseSchema)
  .query(async ({ input, ctx }) => {
    const { organisationId } = input;
    const userId = ctx.user.id;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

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
  });
