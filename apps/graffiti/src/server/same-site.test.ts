import { describe, expect, it } from 'vite-plus/test';

import { isAllowedSameSite } from './same-site';

const APP_ORIGIN = 'https://app.example.com';

const check = (path: string, origin: string | undefined, method = 'POST') =>
  isAllowedSameSite({ method, path, origin, appOrigin: APP_ORIGIN });

describe('isAllowedSameSite', () => {
  it('lets the app post to its own API', () => {
    expect(check('/api/trpc/document.find', APP_ORIGIN)).toBe(true);
  });

  it('refuses another site, a sibling subdomain and a missing Origin on every guarded prefix', () => {
    for (const path of [
      '/fate',
      '/api/account/avatar',
      '/api/trpc/x',
      '/api/files/upload',
      '/api/ai/detect-fields',
      '/api/csc/oauth/callback',
      '/api/branding/logo/team/upload',
      '/api/branding/logo/organisation/org_1',
      '/api/invite/token/accept',
      '/api/sign/token/field',
    ]) {
      expect(check(path, 'https://evil.example.net')).toBe(false);
      expect(check(path, 'https://sibling.example.com')).toBe(false);
      expect(check(path, undefined)).toBe(false);
    }
  });

  it('does not match a path that only starts with a guarded prefix', () => {
    expect(check('/api/trpcx', 'https://evil.example.net')).toBe(true);
  });

  it('never gates /api/auth, which Better Auth checks itself', () => {
    expect(check('/api/auth/sign-in/email', 'https://evil.example.net')).toBe(true);
  });

  it('lets safe methods through from any origin', () => {
    expect(check('/api/files/abc', 'https://evil.example.net', 'GET')).toBe(true);
    expect(check('/api/trpc/x', undefined, 'OPTIONS')).toBe(true);
  });
});
