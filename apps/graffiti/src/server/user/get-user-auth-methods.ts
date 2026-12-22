import type { TUserAuthMethod } from "@graffiti/shared/types/user-auth-method.ts";
import { deriveUserAuthMethods } from "@graffiti/shared/utils/user-auth-methods.ts";
import { count, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { accounts, passkeys } from "../../../db/schema/index";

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
