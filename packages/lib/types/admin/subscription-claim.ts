import { z } from 'zod';

import { ZNameSchema } from '../name';
import { ZClaimFlagsSchema, ZRateLimitArraySchema } from '../subscription';

/**
 * A subscription claim's editable fields, as an admin creates or updates one.
 */
export const ZSubscriptionClaimDataSchema = z.object({
  name: ZNameSchema,
  teamCount: z.number().int().min(0),
  memberCount: z.number().int().min(0),
  envelopeItemCount: z.number().int().min(1),
  recipientCount: z.number().int().min(0),
  envelopeContentCount: z.number().int().min(0),
  envelopeContentImageCount: z.number().int().min(0),
  flags: ZClaimFlagsSchema,
  documentRateLimits: ZRateLimitArraySchema,
  documentQuota: z.number().int().min(0).nullable(),
  emailRateLimits: ZRateLimitArraySchema,
  emailQuota: z.number().int().min(0).nullable(),
  apiRateLimits: ZRateLimitArraySchema,
  apiQuota: z.number().int().min(0).nullable(),
});

export type TSubscriptionClaimData = z.infer<typeof ZSubscriptionClaimDataSchema>;
