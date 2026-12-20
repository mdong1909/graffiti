import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { logger } from '../../../utils/logger';

const LEGACY_SERVICE_ACCOUNT_EMAIL = 'serviceaccount@documenso.com';

export const legacyServiceAccountEmail = () => {
  try {
    if (process.env.NEXT_PRIVATE_LEGACY_SERVICE_ACCOUNT_EMAIL) {
      return process.env.NEXT_PRIVATE_LEGACY_SERVICE_ACCOUNT_EMAIL;
    }

    const { hostname } = new URL(process.env.NEXT_PUBLIC_WEBAPP_URL || 'http://localhost:3000');

    return `serviceaccount@${hostname}`;
  } catch {
    return LEGACY_SERVICE_ACCOUNT_EMAIL;
  }
};

export const migrateLegacyServiceAccount = async () => {
  if (legacyServiceAccountEmail() !== LEGACY_SERVICE_ACCOUNT_EMAIL) {
    logger.info(`Migrating legacy service account to new email: ${legacyServiceAccountEmail()}`);

    await db
      .update(users)
      .set({
        email: legacyServiceAccountEmail(),
      })
      .where(eq(users.email, LEGACY_SERVICE_ACCOUNT_EMAIL));
  }
};
