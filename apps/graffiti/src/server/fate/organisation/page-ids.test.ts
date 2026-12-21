import { describe, expect, it } from 'vite-plus/test';

import { organisationGroupsPageId, parseOrganisationGroupsPageId, parseOrganisationMembersPageId } from './page-ids';

describe('organisationGroupsPageId', () => {
  it('gives the same id for the same arguments in any order', () => {
    const first = organisationGroupsPageId({
      organisationId: 'org_1',
      page: 2,
      types: ['CUSTOM'],
    });
    const second = organisationGroupsPageId({
      types: ['CUSTOM'],
      page: 2,
      organisationId: 'org_1',
    });

    expect(first).toBe(second);
  });

  it('answers null without an organisation or with a page size over the cap', () => {
    expect(organisationGroupsPageId({ page: 1 })).toBeNull();
    expect(organisationGroupsPageId({ organisationId: 'org_1', perPage: 500 })).toBeNull();
  });
});

describe('parseOrganisationGroupsPageId', () => {
  it('reads back the arguments an id was made from', () => {
    const id = organisationGroupsPageId({
      organisationId: 'org_1',
      query: 'sales',
      organisationRoles: ['ADMIN'],
      excludeTeamId: 4,
    });

    expect(parseOrganisationGroupsPageId(id ?? '')).toEqual({
      organisationId: 'org_1',
      query: 'sales',
      organisationRoles: ['ADMIN'],
      excludeTeamId: 4,
    });
  });

  it('refuses ids that are not JSON, have the wrong length or fail the schema', () => {
    expect(parseOrganisationGroupsPageId('not json')).toBeNull();
    expect(parseOrganisationGroupsPageId('["org_1"]')).toBeNull();
    expect(parseOrganisationMembersPageId(JSON.stringify([null, null, null, null, null]))).toBeNull();
  });
});
