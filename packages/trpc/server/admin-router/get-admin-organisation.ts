import { desc, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { organisationMonthlyStats, organisations } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

import { adminProcedure } from '../trpc';
import {
  ZGetAdminOrganisationRequestSchema,
  ZGetAdminOrganisationResponseSchema,
} from './get-admin-organisation.types';

export const getAdminOrganisationRoute = adminProcedure
  .input(ZGetAdminOrganisationRequestSchema)
  .output(ZGetAdminOrganisationResponseSchema)
  .query(async ({ input, ctx }) => {
    const { organisationId } = input;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

    return await getAdminOrganisation({
      organisationId,
    });
  });

type GetOrganisationOptions = {
  organisationId: string;
};

export const getAdminOrganisation = async ({ organisationId }: GetOrganisationOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisationId),
    with: {
      organisationClaim: true,
      organisationGlobalSettings: true,
      teams: true,
      monthlyStats: {
        orderBy: desc(organisationMonthlyStats.period),
      },
      members: {
        with: {
          organisationGroupMembers: {
            with: {
              group: true,
            },
          },
          user: {
            columns: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation not found',
    });
  }

  return {
    ...organisation,
  };
};
