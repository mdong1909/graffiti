import { db } from "@graffiti/db";
import { accounts, passkeys } from "@graffiti/db/schema";
import { count, eq } from "drizzle-orm";

import type { TUserAuthMethod } from "../../types/user-auth-method";
import { deriveUserAuthMethods } from "../../utils/user-auth-methods";

export type GetUserAuthMethodsOptions = {
  userId: number;
};

/**
 * Get the distinct sign in methods available to a user, such as password,
 * passkey or linked OAuth providers.
 */
export const getUserAuthMethods = async ({
  userId,
}: GetUserAuthMethodsOptions): Promise<Array<TUserAuthMethod>> => {
  const [userAccounts, [{ passkeyCount }]] = await Promise.all([
    db
      .select({
        providerId: accounts.providerId,
      })
      .from(accounts)
      .where(eq(accounts.userId, userId)),
    db
      .select({
        passkeyCount: count(),
      })
      .from(passkeys)
      .where(eq(passkeys.userId, userId)),
  ]);

  const providers = userAccounts.map((account) => account.providerId);

  return deriveUserAuthMethods({
    hasPassword: providers.includes("credential"),
    passkeyCount,
    accountProviders: providers.filter((provider) => provider !== "credential"),
  });
};
