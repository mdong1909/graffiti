import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { getAppUrl } from '../../../constants/app';
import { getConfig } from '../../../utils/config';
import { createPersonalOrganisation } from '../../organisation/create-organisation';

const LEGACY_DELETED_ACCOUNT_EMAIL = 'deleted-account@documenso.com';

export const deletedServiceAccountEmail = () => {
  try {
    const configuredEmail = getConfig().DELETED_SERVICE_ACCOUNT_EMAIL;

    if (configuredEmail) {
      return configuredEmail;
    }

    const { hostname } = new URL(getAppUrl());

    return `deleted-account@${hostname}`;
  } catch {
    return LEGACY_DELETED_ACCOUNT_EMAIL;
  }
};

/**
 * The account orphaned envelopes move to when a team, organisation or user is deleted. It is created
 * the first time it is needed, so a fresh database needs no seed or migration for it.
 */
export const deletedAccountServiceAccount = async () => {
  const existing = await findDeletedAccountServiceAccount();

  if (existing && existing.ownedOrganisations[0]?.teams[0]) {
    return existing;
  }

  const userId = existing?.id ?? (await insertDeletedAccountServiceUser());

  await createPersonalOrganisation({
    userId,
    throwErrorOnOrganisationCreationFailure: true,
  });

  const serviceAccount = await findDeletedAccountServiceAccount();

  if (!serviceAccount?.ownedOrganisations[0]?.teams[0]) {
    throw new Error('Could not create the deleted account service account');
  }

  return serviceAccount;
};

const findDeletedAccountServiceAccount = async () =>
  await db.query.users.findFirst({
    where: eq(users.email, deletedServiceAccountEmail()),
    columns: {
      id: true,
      email: true,
    },
    with: {
      ownedOrganisations: {
        columns: {
          id: true,
        },
        with: {
          teams: {
            columns: {
              id: true,
            },
          },
        },
      },
    },
  });

// No credential account: nobody signs in as it.
const insertDeletedAccountServiceUser = async () => {
  const email = deletedServiceAccountEmail();
  const now = new Date();

  const [inserted] = await db
    .insert(users)
    .values({
      name: 'Deleted Account',
      email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({
      target: users.email,
    })
    .returning({
      id: users.id,
    });

  if (inserted) {
    return inserted.id;
  }

  const concurrentlyInserted = await findDeletedAccountServiceAccount();

  if (!concurrentlyInserted) {
    throw new Error('Could not create the deleted account service account');
  }

  return concurrentlyInserted.id;
};
