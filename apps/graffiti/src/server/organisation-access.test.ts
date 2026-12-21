import { describe, expect, it } from 'vite-plus/test';

import { resolveOrganisationAccess } from './organisation-access';

const buildOrganisation = (url: string, role: 'ADMIN' | 'MANAGER' | 'MEMBER') => ({
  url,
  currentOrganisationRole: role,
});

describe('resolveOrganisationAccess', () => {
  const organisations = [buildOrganisation('acme', 'MEMBER'), buildOrganisation('globex', 'MANAGER')];

  it('lets a plain member open a page that needs no management rights', () => {
    const access = resolveOrganisationAccess({ organisations, orgUrl: 'acme', requiresManage: false });

    expect(access.status).toBe('ok');
  });

  it('answers not-found for an organisation the user does not belong to', () => {
    const access = resolveOrganisationAccess({ organisations, orgUrl: 'initech', requiresManage: false });

    expect(access).toEqual({ status: 'not-found' });
  });

  it('forbids a plain member from a settings page', () => {
    const access = resolveOrganisationAccess({ organisations, orgUrl: 'acme', requiresManage: true });

    expect(access).toEqual({ status: 'forbidden' });
  });

  it('lets a manager open a settings page', () => {
    const access = resolveOrganisationAccess({ organisations, orgUrl: 'globex', requiresManage: true });

    expect(access.status).toBe('ok');
  });
});
