import { describe, expect, it } from 'vite-plus/test';

import { getLayoutMode, shouldHideAppHeader, shouldHideRecipientHeader } from './layout-mode';

describe('getLayoutMode', () => {
  it('uses the settings layout for user, admin, organisation and team settings', () => {
    expect(getLayoutMode('/settings/profile')).toBe('settings');
    expect(getLayoutMode('/admin/users/1')).toBe('settings');
    expect(getLayoutMode('/o/acme/settings/general')).toBe('settings');
    expect(getLayoutMode('/t/acme/settings/members')).toBe('settings');
  });

  it('keeps the default layout for the documents pages and for look-alike paths', () => {
    expect(getLayoutMode('/t/acme/documents')).toBeNull();
    expect(getLayoutMode('/o/acme')).toBeNull();
    expect(getLayoutMode('/settingsx')).toBeNull();
    expect(getLayoutMode('/t/settings/documents')).toBeNull();
  });
});

describe('shouldHideAppHeader', () => {
  it('hides the header on the document editor only', () => {
    expect(shouldHideAppHeader('/t/acme/documents/12/edit')).toBe(true);
    expect(shouldHideAppHeader('/t/acme/documents/12')).toBe(false);
    expect(shouldHideAppHeader('/t/acme/documents/12/logs')).toBe(false);
  });
});

describe('shouldHideRecipientHeader', () => {
  it('hides the header on the signing page but not on its sub-pages or the report page', () => {
    expect(shouldHideRecipientHeader('/sign/abc')).toBe(true);
    expect(shouldHideRecipientHeader('/sign/abc/complete')).toBe(false);
    expect(shouldHideRecipientHeader('/report/abc')).toBe(false);
  });
});
