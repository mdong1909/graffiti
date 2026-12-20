import { db } from '@graffiti/db';
import { EnvelopeType, OrganisationMemberRole } from '@graffiti/db/enums';
import { envelopes, teams } from '@graffiti/db/schema';
import { and, eq, inArray, isNull } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { buildOrganisationAccessCondition } from './organisation-access';

export type GetOrganisationAnalyticsScopeOptions = {
  organisationId: string;
  userId: number;
};

/**
 * Authorise the caller for organisation analytics (organisation ADMIN only) and
 * build the envelope scope used by every organisation analytics procedure.
 *
 * The organisation ADMIN role authorises organisation-wide visibility. The internal
 * ADMIN group is attached to every team by `createTeam` and cannot be detached, so
 * every non-deleted document across the organisation's teams is in scope and no
 * per-document visibility filtering is applied.
 */
export const getOrganisationAnalyticsScope = async ({
  organisationId,
  userId,
}: GetOrganisationAnalyticsScopeOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: [OrganisationMemberRole.ADMIN],
      }),
    columns: {
      id: true,
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to view analytics for this organisation',
    });
  }

  /**
   * Condition on the `envelopes` table selecting every non-deleted document across the
   * organisation's teams.
   */
  const envelopeScope = and(
    eq(envelopes.type, EnvelopeType.DOCUMENT),
    isNull(envelopes.deletedAt),
    inArray(envelopes.teamId, db.select({ id: teams.id }).from(teams).where(eq(teams.organisationId, organisation.id))),
  );

  return {
    organisationId: organisation.id,
    userId,
    envelopeScope,
  };
};

export type OrganisationAnalyticsScope = Awaited<ReturnType<typeof getOrganisationAnalyticsScope>>;

export type OrganisationAnalyticsTeam = {
  id: number;
  name: string;
  url: string;
  avatarImageId: string | null;
};

/**
 * Every team in the organisation, sorted by name.
 */
export const getOrganisationAnalyticsTeams = async (
  organisationId: string,
): Promise<Array<OrganisationAnalyticsTeam>> => {
  const organisationTeams = await db.query.teams.findMany({
    where: eq(teams.organisationId, organisationId),
    columns: {
      id: true,
      name: true,
      url: true,
      avatarImageId: true,
    },
  });

  return organisationTeams.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
};
