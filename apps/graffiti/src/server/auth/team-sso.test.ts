import { describe, expect, it } from 'vite-plus/test';

import { createAuthPolicy } from './policy';
import { assertTeamSsoEmailAllowed, assertTeamSsoSignupEnabled } from './team-sso';

describe('assertTeamSsoEmailAllowed', () => {
  it('refuses the shared callback, which does not name the provider in its path', async () => {
    await expect(
      assertTeamSsoEmailAllowed({ path: '/sso/callback', params: {} }, 'person@example.com'),
    ).rejects.toMatchObject({
      body: {
        code: 'SSO_CALLBACK_NOT_ALLOWED',
      },
    });
  });
});

describe('assertTeamSsoSignupEnabled', () => {
  const callback = { path: '/sso/callback/:providerId', params: { providerId: 'team-1' } };

  it('refuses a new account through a portal when OIDC sign-up is disabled', () => {
    const policy = createAuthPolicy((key) => (key === 'DISABLE_OIDC_SIGNUP' ? 'true' : undefined));

    expect(() => assertTeamSsoSignupEnabled(policy, callback)).toThrow('Sign up is disabled');
  });

  it('leaves other sign-ups to their own switches', () => {
    const policy = createAuthPolicy((key) => (key === 'DISABLE_OIDC_SIGNUP' ? 'true' : undefined));

    expect(() => assertTeamSsoSignupEnabled(policy, { path: '/sign-up/email' })).not.toThrow();
  });
});
