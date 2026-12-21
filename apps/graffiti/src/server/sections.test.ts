import { describe, expect, it } from 'vite-plus/test';

import { getPageRedirect, getSection, getTeamUrlFromPath, isRecipientPath } from './sections';

describe('getSection', () => {
  it('guards the admin tree as admin, and only that tree', () => {
    expect(getSection('/admin')).toBe('admin');
    expect(getSection('/admin/users/12')).toBe('admin');
    expect(getSection('/administrator')).toBe('public');
  });

  it('guards settings, team and organisation pages', () => {
    expect(getSection('/settings/profile')).toBe('authenticated');
    expect(getSection('/t/acme/documents/4')).toBe('authenticated');
    expect(getSection('/o/acme/settings/general')).toBe('authenticated');
  });

  it('leaves organisation sign-in, sign-in, signing and share pages public', () => {
    expect(getSection('/o/acme/signin')).toBe('public');
    expect(getSection('/o/acme/signin/')).toBe('public');
    expect(getSection('/signin')).toBe('public');
    expect(getSection('/sign/abc123')).toBe('public');
    expect(getSection('/share/xyz')).toBe('public');
    expect(getSection('/organisation/invite/tok')).toBe('public');
    expect(getSection('/team/verify/email/tok')).toBe('public');
  });
});

describe('getPageRedirect', () => {
  it('sends section roots to their first page', () => {
    expect(getPageRedirect('/settings')).toBe('/settings/profile');
    expect(getPageRedirect('/o/acme/settings/')).toBe('/o/acme/settings/general');
    expect(getPageRedirect('/t/acme/settings')).toBe('/t/acme/settings/general');
    expect(getPageRedirect('/documents')).toBe('/');
  });

  it('leaves real pages alone', () => {
    expect(getPageRedirect('/settings/security')).toBeNull();
    expect(getPageRedirect('/t/acme/documents')).toBeNull();
  });
});

describe('getTeamUrlFromPath', () => {
  it('reads the team URL of a team page and nothing else', () => {
    expect(getTeamUrlFromPath('/t/acme/documents')).toBe('acme');
    expect(getTeamUrlFromPath('/t/acme')).toBe('acme');
    expect(getTeamUrlFromPath('/o/acme/settings')).toBeNull();
    expect(getTeamUrlFromPath('/team/verify/email/x')).toBeNull();
  });
});

describe('isRecipientPath', () => {
  it('matches signing and report pages', () => {
    expect(isRecipientPath('/sign/abc')).toBe(true);
    expect(isRecipientPath('/report/abc')).toBe(true);
  });

  it('ignores other pages and a bare prefix', () => {
    expect(isRecipientPath('/sign')).toBe(false);
    expect(isRecipientPath('/signin')).toBe(false);
    expect(isRecipientPath('/d/abc')).toBe(false);
    expect(isRecipientPath('/t/acme/documents')).toBe(false);
  });
});
