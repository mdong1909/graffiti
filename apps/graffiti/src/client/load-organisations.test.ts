import { describe, expect, it } from 'vite-plus/test';

import { parseOrganisationSession } from './load-organisations';

describe('parseOrganisationSession', () => {
  it('turns the organisation, claim and team dates back into dates and keeps the rest', () => {
    const [organisation] = parseOrganisationSession(
      JSON.stringify([
        {
          id: 'org_1',
          name: 'Acme',
          url: 'acme',
          type: 'ORGANISATION',
          avatarImageId: null,
          ownerUserId: 1,
          currentOrganisationRole: 'ADMIN',
          createdAt: '2026-01-02T03:04:05.000Z',
          updatedAt: '2026-02-03T04:05:06.000Z',
          organisationClaim: {
            id: 'claim_1',
            originalSubscriptionClaimId: null,
            teamCount: 1,
            memberCount: 2,
            recipientCount: 3,
            envelopeItemCount: 6,
            envelopeContentCount: 4,
            envelopeContentImageCount: 5,
            flags: {},
            createdAt: '2026-03-04T05:06:07.000Z',
            updatedAt: '2026-04-05T06:07:08.000Z',
          },
          teams: [
            {
              id: 7,
              name: 'Sales',
              url: 'sales',
              avatarImageId: null,
              organisationId: 'org_1',
              currentTeamRole: 'MEMBER',
              teamEmail: null,
              preferences: {
                aiFeaturesEnabled: false,
              },
              createdAt: '2026-05-06T07:08:09.000Z',
            },
          ],
        },
      ]),
    );

    expect(organisation?.createdAt).toEqual(new Date('2026-01-02T03:04:05.000Z'));
    expect(organisation?.updatedAt).toEqual(new Date('2026-02-03T04:05:06.000Z'));
    expect(organisation?.organisationClaim.createdAt).toEqual(new Date('2026-03-04T05:06:07.000Z'));
    expect(organisation?.organisationClaim.memberCount).toBe(2);
    expect(organisation?.teams[0]?.createdAt).toEqual(new Date('2026-05-06T07:08:09.000Z'));
    expect(organisation?.teams[0]?.url).toBe('sales');
  });

  it('refuses text that is not the session shape', () => {
    expect(() => parseOrganisationSession(JSON.stringify([{ id: 'org_1' }]))).toThrow();
  });
});
