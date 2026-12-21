import { db } from '@graffiti/db';
import { accounts, organisations } from '@graffiti/db/schema';
import { eq, inArray, sql } from 'drizzle-orm';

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
    // Better Auth's SSO plugin keys a provider to the organisation, and each person who signed in
    // through it holds an account under the provider's id.
    const { rows: ssoProviders } = await tx.execute<{ providerId: string }>(
      sql`DELETE FROM "ssoProvider" WHERE "organizationId" = ${organisation.id} RETURNING "providerId"`,
    );

    if (ssoProviders.length > 0) {
      await tx.delete(accounts).where(
        inArray(
          accounts.providerId,
          ssoProviders.map((provider) => provider.providerId),
        ),
      );
    }

    await tx.delete(organisations).where(eq(organisations.id, organisation.id));
  });
};
