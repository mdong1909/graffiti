import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { logger } from '../../../utils/logger';

const LEGACY_DELETED_ACCOUNT_EMAIL = 'deleted-account@documenso.com';

export const deletedServiceAccountEmail = () => {
  try {
    if (process.env.NEXT_PRIVATE_DELETED_SERVICE_ACCOUNT_EMAIL) {
      return process.env.NEXT_PRIVATE_DELETED_SERVICE_ACCOUNT_EMAIL;
    }

    const { hostname } = new URL(process.env.NEXT_PUBLIC_WEBAPP_URL || 'http://localhost:3000');

    return `deleted-account@${hostname}`;
  } catch {
    return LEGACY_DELETED_ACCOUNT_EMAIL;
  }
};

export const deletedAccountServiceAccount = async () => {
  const serviceAccount = await db.query.users.findFirst({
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

  if (!serviceAccount) {
    throw new Error('Deleted account service account not found, have you ran the appropriate migrations?');
  }

  return serviceAccount;
};

export const migrateDeletedAccountServiceAccount = async () => {
  if (deletedServiceAccountEmail() !== LEGACY_DELETED_ACCOUNT_EMAIL) {
    logger.info(`Migrating deleted account service account to new email: ${deletedServiceAccountEmail()}`);

    await db
      .update(users)
      .set({
        email: deletedServiceAccountEmail(),
      })
      .where(eq(users.email, LEGACY_DELETED_ACCOUNT_EMAIL));
  }
};
