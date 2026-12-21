import { db } from '@graffiti/db';
import { organisationMembers } from '@graffiti/db/schema';
import { and, eq, exists, or } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { buildTeamAccessCondition } from '../team/team-access';

type GetOrganisationOptions = {
  userId: number;

  /**
   * The ID or URL of the organisation.
   */
  organisationReference: string;
};

/**
 * An organisation the user is a member of, with its settings, claim, member ids and the teams the user can reach.
 */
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
