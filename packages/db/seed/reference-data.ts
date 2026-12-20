import { db } from '../src/client';
import { counters, siteSettings, subscriptionClaims } from '../src/schema';

const INTERNAL_CLAIMS: Array<typeof subscriptionClaims.$inferInsert> = [
  {
    id: 'earlyAdopter',
    name: 'Early Adopter',
    locked: true,
    teamCount: 0,
    memberCount: 0,
    flags: {
      hidePoweredBy: true,
      unlimitedDocuments: true,
      allowCustomBranding: true,
    },
    envelopeItemCount: 5,
    apiQuota: null,
    apiRateLimits: [],
    documentQuota: null,
    documentRateLimits: [],
    emailQuota: null,
    emailRateLimits: [],
    recipientCount: 0,
    envelopeContentCount: 0,
    envelopeContentImageCount: 0,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    locked: true,
    teamCount: 0,
    memberCount: 0,
    flags: {
      cfr21: true,
      hidePoweredBy: true,
      unlimitedDocuments: true,
      allowCustomBranding: true,
    },
    envelopeItemCount: 10,
    apiQuota: null,
    apiRateLimits: [],
    documentQuota: null,
    documentRateLimits: [],
    emailQuota: null,
    emailRateLimits: [],
    recipientCount: 0,
    envelopeContentCount: 0,
    envelopeContentImageCount: 0,
  },
  {
    id: 'free',
    name: 'Free',
    locked: true,
    teamCount: 1,
    memberCount: 1,
    flags: {},
    envelopeItemCount: 5,
    apiQuota: null,
    apiRateLimits: [],
    documentQuota: null,
    documentRateLimits: [],
    emailQuota: null,
    emailRateLimits: [],
    recipientCount: 0,
    envelopeContentCount: 0,
    envelopeContentImageCount: 0,
  },
  {
    id: 'individual',
    name: 'Individual',
    locked: true,
    teamCount: 1,
    memberCount: 1,
    flags: {
      unlimitedDocuments: true,
    },
    envelopeItemCount: 5,
    apiQuota: null,
    apiRateLimits: [],
    documentQuota: null,
    documentRateLimits: [],
    emailQuota: null,
    emailRateLimits: [],
    recipientCount: 0,
    envelopeContentCount: 0,
    envelopeContentImageCount: 0,
  },
  {
    id: 'platform',
    name: 'Platform',
    locked: true,
    teamCount: 1,
    memberCount: 0,
    flags: {
      hidePoweredBy: true,
      unlimitedDocuments: true,
      allowCustomBranding: true,
    },
    envelopeItemCount: 10,
    apiQuota: null,
    apiRateLimits: [],
    documentQuota: null,
    documentRateLimits: [],
    emailQuota: null,
    emailRateLimits: [],
    recipientCount: 0,
    envelopeContentCount: 0,
    envelopeContentImageCount: 0,
  },
  {
    id: 'team',
    name: 'Teams',
    locked: true,
    teamCount: 1,
    memberCount: 5,
    flags: {
      unlimitedDocuments: true,
      allowCustomBranding: true,
    },
    envelopeItemCount: 5,
    apiQuota: null,
    apiRateLimits: [],
    documentQuota: null,
    documentRateLimits: [],
    emailQuota: null,
    emailRateLimits: [],
    recipientCount: 0,
    envelopeContentCount: 0,
    envelopeContentImageCount: 0,
  },
];

export const seedReferenceData = async () => {
  await db.insert(subscriptionClaims).values(INTERNAL_CLAIMS).onConflictDoNothing();

  await db
    .insert(counters)
    .values([
      { id: 'document', value: 0 },
      { id: 'template', value: 0 },
    ])
    .onConflictDoNothing();

  await db
    .insert(siteSettings)
    .values({
      id: 'site.banner',
      enabled: false,
      data: {
        content: 'This is a test banner',
        bgColor: '#000000',
        textColor: '#ffffff',
      },
    })
    .onConflictDoNothing();
};
