import type { SubscriptionClaim } from '@graffiti/db/types';
import { DEFAULT_ENVELOPE_CONTENT_COUNT, DEFAULT_ENVELOPE_CONTENT_IMAGE_COUNT } from '../constants/envelope-content';

const DEFAULT_ENVELOPE_ITEM_COUNT = 5;

const DEFAULT_RECIPIENT_COUNT = 20;

export const generateDefaultSubscriptionClaim = (): Omit<
  SubscriptionClaim,
  'id' | 'organisation' | 'createdAt' | 'updatedAt' | 'originalSubscriptionClaimId'
> => {
  return {
    name: '',
    teamCount: 1,
    memberCount: 1,
    envelopeItemCount: DEFAULT_ENVELOPE_ITEM_COUNT,
    recipientCount: DEFAULT_RECIPIENT_COUNT,
    envelopeContentCount: DEFAULT_ENVELOPE_CONTENT_COUNT,
    envelopeContentImageCount: DEFAULT_ENVELOPE_CONTENT_IMAGE_COUNT,
    locked: false,
    flags: {},

    documentRateLimits: [],
    documentQuota: null,
    emailRateLimits: [],
    emailQuota: null,
    apiRateLimits: [],
    apiQuota: null,
  };
};
