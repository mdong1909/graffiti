import { describe, expect, it } from 'vite-plus/test';

import { assertOrganisationSsoEmailAllowed, assertOrganisationSsoSignupEnabled } from './organisation-sso';
import { createAuthPolicy } from './policy';

describe('assertOrganisationSsoEmailAllowed', () => {
  it('refuses the shared callback, which does not name the provider in its path', async () => {
    await expect(
      assertOrganisationSsoEmailAllowed({ path: '/sso/callback', params: {} }, 'person@example.com'),
    ).rejects.toMatchObject({
      body: {
        code: 'SSO_CALLBACK_NOT_ALLOWED',
      },
    });
  });
});

describe('assertOrganisationSsoSignupEnabled', () => {
  const callback = { path: '/sso/callback/:providerId', params: { providerId: 'organisation-1' } };

  it('refuses a new account through a portal when OIDC sign-up is disabled', () => {
    const policy = createAuthPolicy((key) => (key === 'DISABLE_OIDC_SIGNUP' ? 'true' : undefined));

    expect(() => assertOrganisationSsoSignupEnabled(policy, callback)).toThrow('Sign up is disabled');
  });

  it('leaves other sign-ups to their own switches', () => {
    const policy = createAuthPolicy((key) => (key === 'DISABLE_OIDC_SIGNUP' ? 'true' : undefined));

    expect(() => assertOrganisationSsoSignupEnabled(policy, { path: '/sign-up/email' })).not.toThrow();
  });
});
