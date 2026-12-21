import { passkeyClient } from '@better-auth/passkey/client';
import { ssoClient } from '@better-auth/sso/client';
import { inferAdditionalFields, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'void/client';

// `auth` from `void/client` only has the email, password and social calls. The plugins in `auth.ts`
// (two-factor, passkey, SSO) need their client halves on top of it.
export const authClient = createAuthClient({
  basePath: '/api/auth',
  plugins: [
    twoFactorClient(),
    passkeyClient(),
    ssoClient(),
    inferAdditionalFields({
      user: {
        signature: {
          type: 'string',
          required: false,
        },
      },
    }),
  ],
});
