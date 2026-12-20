import { db } from '@graffiti/db';
import type { OrganisationMemberRole } from '@graffiti/db/enums';
import { organisationGroupMembers, organisationGroups, organisationMembers } from '@graffiti/db/schema';
import type { AnyColumn } from 'drizzle-orm';
import { and, eq, inArray } from 'drizzle-orm';

type OrganisationAccessOptions = {
  organisationId: string | undefined;
  userId: number;
  roles?: Array<OrganisationMemberRole>;
};

/**
 * Drizzle counterpart of `buildOrganisationWhereQuery`. Pass the organisation table, or the aliased
 * table a relational query hands to its `where` callback. The outer column only appears on the left of
 * `inArray`, because aliased columns lose their alias when nested inside a subquery.
 */
export const buildOrganisationAccessCondition = (
  organisation: { id: AnyColumn },
  { organisationId, userId, roles }: OrganisationAccessOptions,
) => {
  const memberCondition = roles
    ? and(
        eq(organisationMembers.userId, userId),
        inArray(
          organisationMembers.id,
          db
            .select({ id: organisationGroupMembers.organisationMemberId })
            .from(organisationGroupMembers)
            .innerJoin(organisationGroups, eq(organisationGroups.id, organisationGroupMembers.groupId))
            .where(inArray(organisationGroups.organisationRole, roles)),
        ),
      )
    : eq(organisationMembers.userId, userId);

  return and(
    organisationId === undefined ? undefined : eq(organisation.id, organisationId),
    inArray(
      organisation.id,
      db.select({ id: organisationMembers.organisationId }).from(organisationMembers).where(memberCondition),
    ),
  );
};
