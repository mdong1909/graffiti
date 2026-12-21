import { seedUser } from '@graffiti/db/seed/users';
import type { APIRequestContext } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';

import { newAnonymousApi } from '../../../fixtures/api-contexts';
import { apiSignInAs } from '../../../fixtures/api-seeds';
import { callFate } from '../../../fixtures/fate';

test.describe.configure({ mode: 'parallel' });

const CLAIM_DATA = {
  name: 'Access probe claim',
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
    name: 'adminTeams',
    args: {
      page: 1,
      perPage: 10,
    },
    select: ['count', 'teams.name'],
  },
  {
    name: 'adminTeam',
    args: {
      id: 1,
    },
    select: ['name'],
  },
  {
    name: 'adminTeamStats',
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
    name: 'adminTeam.create',
    input: {
      ownerUserId: 1,
      data: {
        name: 'Access probe',
      },
    },
  },
  {
    name: 'adminTeam.update',
    input: {
      teamId: 1,
      data: {
        name: 'Access probe',
      },
    },
  },
  {
    name: 'adminTeam.delete',
    input: {
      teamId: 1,
      teamName: 'Access probe',
      sendEmailToOwner: false,
    },
  },
  {
    name: 'adminTeam.resetMonthlyStat',
    input: {
      teamId: 1,
      counter: 'document',
    },
  },
  {
    name: 'adminTeamMember.promoteToOwner',
    input: {
      teamId: 1,
      userId: 1,
    },
  },
  {
    name: 'adminTeamMember.updateRole',
    input: {
      teamId: 1,
      userId: 1,
      role: 'ADMIN',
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

test('[FATE_ADMIN_TEAMS]: a signed-out caller is refused on every root and mutation', async () => {
  await expectRefusedEverywhere(await newAnonymousApi());
});

test('[FATE_ADMIN_TEAMS]: a signed-in non-admin is refused on every root and mutation', async () => {
  const { user } = await seedUser({ isAdmin: false });

  await expectRefusedEverywhere(await apiSignInAs(user));
});
