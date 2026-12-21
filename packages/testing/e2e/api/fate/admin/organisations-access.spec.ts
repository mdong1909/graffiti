import { seedUser } from '@graffiti/db/seed/users';
import type { APIRequestContext } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';

import { newAnonymousApi } from '../../../fixtures/api-contexts';
import { apiSignInAs } from '../../../fixtures/api-seeds';
import { callFate } from '../../../fixtures/fate';

test.describe.configure({ mode: 'parallel' });

const CLAIM_DATA = {
  name: 'Access probe claim',
  teamCount: 1,
  memberCount: 1,
  envelopeItemCount: 1,
  recipientCount: 1,
  envelopeContentCount: 1,
  envelopeContentImageCount: 1,
  flags: {},
  documentRateLimits: [],
  documentQuota: null,
  emailRateLimits: [],
  emailQuota: null,
  apiRateLimits: [],
  apiQuota: null,
};

const ROOTS = [
  {
    name: 'adminOrganisations',
    args: {
      page: 1,
      perPage: 10,
    },
    select: ['count', 'organisations.name'],
  },
  {
    name: 'adminOrganisation',
    args: {
      id: 'org_access-probe',
    },
    select: ['name'],
  },
  {
    name: 'adminTeam',
    args: {
      id: 1,
    },
    select: ['name'],
  },
  {
    name: 'adminOrganisationStats',
    args: {
      page: 1,
      perPage: 10,
    },
    select: ['count', 'stats.name'],
  },
  {
    name: 'subscriptionClaims',
    args: {
      page: 1,
      perPage: 10,
    },
    select: ['count', 'claims.name'],
  },
];

const MUTATIONS = [
  {
    name: 'adminOrganisation.create',
    input: {
      ownerUserId: 1,
      data: {
        name: 'Access probe',
      },
    },
  },
  {
    name: 'adminOrganisation.update',
    input: {
      organisationId: 'org_access-probe',
      data: {
        name: 'Access probe',
      },
    },
  },
  {
    name: 'adminOrganisation.delete',
    input: {
      organisationId: 'org_access-probe',
      organisationName: 'Access probe',
      sendEmailToOwner: false,
    },
  },
  {
    name: 'adminOrganisation.resetMonthlyStat',
    input: {
      organisationId: 'org_access-probe',
      counter: 'document',
    },
  },
  {
    name: 'adminOrganisationMember.promoteToOwner',
    input: {
      organisationId: 'org_access-probe',
      userId: 1,
    },
  },
  {
    name: 'adminOrganisationMember.updateRole',
    input: {
      organisationId: 'org_access-probe',
      userId: 1,
      role: 'ADMIN',
    },
  },
  {
    name: 'adminOrganisationMember.delete',
    input: {
      organisationId: 'org_access-probe',
      organisationMemberId: 'member_access-probe',
    },
  },
  {
    name: 'adminTeamMember.delete',
    input: {
      teamId: 1,
      memberId: 'member_access-probe',
    },
  },
  {
    name: 'subscriptionClaim.create',
    input: CLAIM_DATA,
  },
  {
    name: 'subscriptionClaim.update',
    input: {
      id: 'claim_access-probe',
      data: CLAIM_DATA,
    },
  },
  {
    name: 'subscriptionClaim.delete',
    input: {
      id: 'claim_access-probe',
    },
  },
];

const expectRefusedEverywhere = async (api: APIRequestContext) => {
  for (const root of ROOTS) {
    const result = await callFate(api, {
      kind: 'query',
      ...root,
    });

    expect(result, root.name).toMatchObject({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
      },
    });
  }

  for (const mutation of MUTATIONS) {
    const result = await callFate(api, {
      kind: 'mutation',
      ...mutation,
      select: ['id'],
    });

    expect(result, mutation.name).toMatchObject({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
      },
    });
  }
};

test('[FATE_ADMIN_ORGANISATIONS]: a signed-out caller is refused on every root and mutation', async () => {
  await expectRefusedEverywhere(await newAnonymousApi());
});

test('[FATE_ADMIN_ORGANISATIONS]: a signed-in non-admin is refused on every root and mutation', async () => {
  const { user } = await seedUser({ isAdmin: false });

  await expectRefusedEverywhere(await apiSignInAs(user));
});
