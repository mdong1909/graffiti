import { UserAuthMethod } from "../types/user-auth-method.ts";
import type { TUserAuthMethod } from "../types/user-auth-method.ts";

type DeriveUserAuthMethodsOptions = {
  /**
   * Whether the user has a password hash stored.
   */
  hasPassword: boolean;

  /**
   * The number of passkeys registered to the user.
   */
  passkeyCount: number;

  /**
   * The `provider` values of the user's linked `Account` rows.
   */
  accountProviders: Array<string>;
};

const OAUTH_PROVIDER_AUTH_METHODS: Record<string, TUserAuthMethod | undefined> = {
  google: UserAuthMethod.GOOGLE,
  microsoft: UserAuthMethod.MICROSOFT,
  oidc: UserAuthMethod.OIDC,
};

/**
 * Derive the distinct set of sign in methods available to a user.
 *
 * An account from a provider the app no longer has is left out: nobody can sign in with it.
 */
export const deriveUserAuthMethods = ({
  hasPassword,
  passkeyCount,
  accountProviders,
}: DeriveUserAuthMethodsOptions): Array<TUserAuthMethod> => {
  const authMethods = new Set<TUserAuthMethod>();

  if (hasPassword) {
    authMethods.add(UserAuthMethod.PASSWORD);
  }

  if (passkeyCount > 0) {
    authMethods.add(UserAuthMethod.PASSKEY);
  }

  for (const provider of accountProviders) {
    const authMethod = OAUTH_PROVIDER_AUTH_METHODS[provider];

    if (authMethod) {
      authMethods.add(authMethod);
    }
  }

  return Array.from(authMethods);
};
