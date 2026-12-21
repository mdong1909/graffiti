import { z } from 'zod';

import { ZWebhookUrlSchema } from '@graffiti/lib/types/webhook-request';

export const ZUpdateExternal2FAEndpointRequestSchema = z.object({
  data: z.object({
    webhookUrl: ZWebhookUrlSchema,
  }),
});

export const ZUpdateExternal2FAEndpointResponseSchema = z.void();
