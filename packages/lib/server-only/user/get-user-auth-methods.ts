import { db } from '@graffiti/db';
import { passkeys, users } from '@graffiti/db/schema';
import { count, eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TUserAuthMethod } from '../../types/user-auth-method';
import { deriveUserAuthMethods } from '../../utils/user-auth-methods';

export type GetUserAuthMethodsOptions = {
  userId: number;
};

/**
 * Get the distinct sign in methods available to a user, such as password,
 * passkey or linked OAuth providers.
 */
export const getUserAuthMethods = async ({ userId }: GetUserAuthMethodsOptions): Promise<Array<TUserAuthMethod>> => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      password: true,
    },
    with: {
      accounts: {
        columns: {
          provider: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const [{ passkeyCount }] = await db
    .select({
      passkeyCount: count(),
    })
    .from(passkeys)
    .where(eq(passkeys.userId, userId));

  return deriveUserAuthMethods({
    hasPassword: user.password !== null,
    passkeyCount,
    accountProviders: user.accounts.map((account) => account.provider),
  });
};
