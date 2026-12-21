import { and, eq, inArray } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';

import { getMemberOrganisationRole } from '../team/get-member-roles';
import { buildOrganisationAccessCondition } from './organisation-access';

export type GetOrganisationsForUserOptions = {
  userId: number;
  ids?: Array<string>;
  url?: string;
};

/**
 * The organisations the user is a member of, all of them or picked by id or by url, each with the user's highest role
 * in it.
 */
export const getOrganisationsForUser = async ({ userId, ids, url }: GetOrganisationsForUserOptions) => {
  if (ids?.length === 0) {
    return [];
  }

  const rows = await db
    .select({
      id: organisations.id,
      name: organisations.name,
      url: organisations.url,
      type: organisations.type,
      avatarImageId: organisations.avatarImageId,
      ownerUserId: organisations.ownerUserId,
      createdAt: organisations.createdAt,
    })
    .from(organisations)
    .where(
      and(
        ids ? inArray(organisations.id, ids) : undefined,
        url === undefined ? undefined : eq(organisations.url, url),
        buildOrganisationAccessCondition(organisations, {
          organisationId: undefined,
          userId,
        }),
      ),
    );

  return await Promise.all(
    rows.map(async (row) => ({
      ...row,
      currentOrganisationRole: await getMemberOrganisationRole({
        organisationId: row.id,
        reference: {
          type: 'User',
          id: userId,
        },
      }),
    })),
  );
};
