import { router } from '../trpc';
import { createPasskeyAuthenticationOptionsRoute } from './create-passkey-authentication-options';
import { getAuthMethodsRoute } from './get-auth-methods';

// Sign-in, passkey and two-factor management go through Better Auth's client (`auth` from
// `void/client`). What stays here serves the ceremonies Better Auth has no endpoint for.
export const authRouter = router({
  getAuthMethods: getAuthMethodsRoute,
  passkey: router({
    createAuthenticationOptions: createPasskeyAuthenticationOptionsRoute,
  }),
});
