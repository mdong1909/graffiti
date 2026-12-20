import { and, eq } from 'drizzle-orm';
import { match } from 'ts-pattern';

import { db } from '@graffiti/db';
import { organisationMonthlyStats } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';
import { adminProcedure } from '../trpc';
import {
  ZResetOrganisationMonthlyStatRequestSchema,
  ZResetOrganisationMonthlyStatResponseSchema,
} from './reset-organisation-monthly-stat.types';

export const resetOrganisationMonthlyStatRoute = adminProcedure
  .input(ZResetOrganisationMonthlyStatRequestSchema)
  .output(ZResetOrganisationMonthlyStatResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { organisationId, counter } = input;

    const period = currentMonthlyPeriod();

    ctx.logger.info({ organisationId, counter, period });

    const data = match(counter)
      .with('document', () => ({ documentCount: 0 }))
      .with('email', () => ({ emailCount: 0 }))
      .with('api', () => ({ apiCount: 0 }))
      .exhaustive();

    const updated = await db
      .update(organisationMonthlyStats)
      .set(data)
      .where(
        and(eq(organisationMonthlyStats.organisationId, organisationId), eq(organisationMonthlyStats.period, period)),
      )
      .returning({ id: organisationMonthlyStats.id });

    if (updated.length === 0) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Monthly stat not found',
      });
    }
  });
