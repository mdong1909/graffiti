import { db } from '@graffiti/db';
import type { organisationMembers } from '@graffiti/db/schema';
import { organisationGroupMembers, organisationGroups } from '@graffiti/db/schema';
import { and, eq, exists, inArray } from 'drizzle-orm';

import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';

export const isOrganisationManager = (memberId: typeof organisationMembers.id) => {
  return exists(
    db
      .select({ id: organisationGroupMembers.id })
      .from(organisationGroupMembers)
      .innerJoin(organisationGroups, eq(organisationGroups.id, organisationGroupMembers.groupId))
      .where(
        and(
          eq(organisationGroupMembers.organisationMemberId, memberId),
          inArray(organisationGroups.organisationRole, ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION']),
        ),
      ),
  );
};
