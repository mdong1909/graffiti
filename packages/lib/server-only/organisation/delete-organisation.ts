import { db } from '@graffiti/db';
import { accounts, organisations } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

import { ORGANISATION_USER_ACCOUNT_TYPE } from '../../constants/organisations';
import { orphanEnvelopes } from '../envelope/orphan-envelopes';

export type DeleteOrganisationOptions = {
  organisation: {
    id: string;
    teams: Array<{ id: number }>;
  };
};

/**
 * Fully tears down an organisation:
 *
 * 1. Orphans every team's envelopes (so foreign key constraints don't block the delete).
 * 2. Removes the organisation's account rows and the organisation itself in a transaction.
 *
 * Authorization must be handled by the caller. This is the shared implementation used by
 * the organisation delete route, the admin delete-organisation job, and account deletion.
 */
export const deleteOrganisation = async ({ organisation }: DeleteOrganisationOptions) => {
  // Orphan all envelopes to get rid of foreign key constraints.
  await Promise.all(organisation.teams.map(async (team) => orphanEnvelopes({ teamId: team.id })));

  await db.transaction(async (tx) => {
    await tx
      .delete(accounts)
      .where(and(eq(accounts.type, ORGANISATION_USER_ACCOUNT_TYPE), eq(accounts.provider, organisation.id)));

    await tx.delete(organisations).where(eq(organisations.id, organisation.id));
  });
};
