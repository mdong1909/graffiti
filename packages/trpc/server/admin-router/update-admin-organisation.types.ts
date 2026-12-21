import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

import { ZTeamUrlSchema } from '@graffiti/lib/types/team/schema';
import { ZCreateSubscriptionClaimRequestSchema } from './create-subscription-claim.types';

export const ZUpdateAdminOrganisationRequestSchema = z.object({
  organisationId: z.string(),
  data: z.object({
    name: ZNameSchema.optional(),
    url: ZTeamUrlSchema.optional(),
    claims: ZCreateSubscriptionClaimRequestSchema.pick({
      teamCount: true,
      memberCount: true,
      envelopeItemCount: true,
      recipientCount: true,
      envelopeContentCount: true,
      envelopeContentImageCount: true,
      flags: true,
      documentRateLimits: true,
      documentQuota: true,
      emailRateLimits: true,
      emailQuota: true,
      apiRateLimits: true,
      apiQuota: true,
    }).optional(),
    originalSubscriptionClaimId: z.string().optional(),
  }),
  notifyOrganisation: z.boolean().optional(),
});

export const ZUpdateAdminOrganisationResponseSchema = z.object({
  isNotificationSent: z.boolean(),
});
