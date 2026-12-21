import { describe, expect, it } from 'vite-plus/test';

import { assertSigninAllowed, createAuthPolicy, isEmailDomainAllowed } from './policy';

describe('assertSigninAllowed', () => {
  it('refuses a password sign-in once that method is switched off', () => {
    const policy = createAuthPolicy(fromValues({ DISABLE_EMAIL_PASSWORD_SIGNIN: 'true' }));

    expect(() => assertSigninAllowed(policy, { path: '/sign-in/email', providerId: undefined })).toThrow(
      'Sign in is disabled',
    );
  });

  it('refuses the callback of a provider that is switched off', () => {
    const policy = createAuthPolicy(fromValues({ DISABLE_GOOGLE_SIGNIN: 'true' }));

    expect(() => assertSigninAllowed(policy, { path: '/callback/google', providerId: undefined })).toThrow(
      'Sign in is disabled',
    );
  });

  it('leaves the other methods alone', () => {
    const policy = createAuthPolicy(fromValues({ DISABLE_GOOGLE_SIGNIN: 'true' }));

    expect(() => assertSigninAllowed(policy, { path: '/sign-in/email', providerId: undefined })).not.toThrow();
  });

  it('refuses every sign-in path when sign-in is switched off everywhere', () => {
    const policy = createAuthPolicy(fromValues({ DISABLE_SIGNIN: 'true' }));

    expect(() => assertSigninAllowed(policy, { path: '/sign-in/passkey', providerId: undefined })).toThrow(
      'Sign in is disabled',
    );
  });

  it('ignores requests that are not sign-ins', () => {
    const policy = createAuthPolicy(fromValues({ DISABLE_SIGNIN: 'true' }));

    expect(() => assertSigninAllowed(policy, { path: '/get-session', providerId: undefined })).not.toThrow();
  });
});

describe('createAuthPolicy', () => {
  it('turns a provider off when only half its credentials are set', () => {
    const policy = createAuthPolicy(fromValues({ GOOGLE_CLIENT_ID: 'id' }));

    expect(policy.google).toBeUndefined();
  });

  it('lets DISABLE_SIGNUP override a method that is otherwise open', () => {
    const policy = createAuthPolicy(fromValues({ DISABLE_SIGNUP: 'true' }));

    expect(policy.isSignupEnabled('email')).toBe(false);
  });

  it('trusts the OIDC provider email only when verification is skipped', () => {
    const base = { OIDC_WELL_KNOWN: 'https://idp.test/.well-known', OIDC_CLIENT_ID: 'a', OIDC_CLIENT_SECRET: 'b' };

    expect(createAuthPolicy(fromValues(base)).trustedProviders).toEqual([]);
    expect(createAuthPolicy(fromValues({ ...base, OIDC_SKIP_VERIFY: 'true' })).trustedProviders).toEqual(['oidc']);
  });

  it('normalises the allowed signup domains', () => {
    const policy = createAuthPolicy(fromValues({ ALLOWED_SIGNUP_DOMAINS: ' Example.com, ,corp.test ' }));

    expect(policy.allowedSignupDomains()).toEqual(['example.com', 'corp.test']);
  });
});

describe('isEmailDomainAllowed', () => {
  it('allows anyone when no domains are listed', () => {
    expect(isEmailDomainAllowed([], 'a@anywhere.test')).toBe(true);
  });

  it('refuses a lookalike domain', () => {
    expect(isEmailDomainAllowed(['example.com'], 'a@evilexample.com')).toBe(false);
    expect(isEmailDomainAllowed(['example.com'], 'a@example.com')).toBe(true);
  });
});

const fromValues = (values: Record<string, string>) => (key: string) => values[key];
