import { db } from '@graffiti/db';
import { organisationMembers } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import { and, eq, exists, or } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZGetOrganisationRequestSchema, ZGetOrganisationResponseSchema } from './get-organisation.types';

export const getOrganisationRoute = authenticatedProcedure
  //   .meta(getOrganisationMeta)
  .input(ZGetOrganisationRequestSchema)
  .output(ZGetOrganisationResponseSchema)
  .query(async ({ input, ctx }) => {
    const { organisationReference } = input;

    ctx.logger.info({
      input: {
        organisationReference,
      },
    });

    return await getOrganisation({
      userId: ctx.user.id,
      organisationReference,
    });
  });

type GetOrganisationOptions = {
  userId: number;

  /**
   * The ID or URL of the organisation.
   */
  organisationReference: string;
};

export const getOrganisation = async ({ userId, organisationReference }: GetOrganisationOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      and(
        or(eq(organisation.id, organisationReference), eq(organisation.url, organisationReference)),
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
      organisationGlobalSettings: true,
      organisationClaim: true,
      members: {
        columns: {
          id: true,
        },
      },
      teams: {
        where: (team) => buildTeamAccessCondition(team, { teamId: undefined, userId }),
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
    teams: organisation.teams,
  };
};
