import { db } from '@graffiti/db';
import { organisationGroupMembers, organisationMembers } from '@graffiti/db/schema';
import { getHighestOrganisationRoleInGroup } from '@graffiti/lib/utils/organisations';
import { and, eq, exists } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZGetOrganisationsRequestSchema, ZGetOrganisationsResponseSchema } from './get-organisations.types';

export const getOrganisationsRoute = authenticatedProcedure
  //   .meta(getOrganisationsMeta)
  .input(ZGetOrganisationsRequestSchema)
  .output(ZGetOrganisationsResponseSchema)
  .query(async ({ ctx }) => {
    const { user } = ctx;

    return getOrganisations({ userId: user.id });
  });

export const getOrganisations = async ({ userId }: { userId: number }) => {
  const organisations = await db.query.organisations.findMany({
    where: (organisation) =>
      exists(
        db
          .select({ id: organisationMembers.id })
          .from(organisationMembers)
          .where(and(eq(organisationMembers.organisationId, organisation.id), eq(organisationMembers.userId, userId))),
      ),
    with: {
      members: {
        where: eq(organisationMembers.userId, userId),
      },
      groups: {
        where: (group) =>
          exists(
            db
              .select({ id: organisationGroupMembers.id })
              .from(organisationGroupMembers)
              .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
              .where(and(eq(organisationGroupMembers.groupId, group.id), eq(organisationMembers.userId, userId))),
          ),
      },
    },
  });

  return organisations.map(({ groups, ...organisation }) => {
    const currentOrganisationRole = getHighestOrganisationRoleInGroup(groups);

    return {
      ...organisation,
      currentOrganisationRole,
      currentMemberId: organisation.members[0].id,
    };
  });
};
