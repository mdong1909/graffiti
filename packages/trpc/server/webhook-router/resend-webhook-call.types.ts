import { z } from 'zod';

export const ZResendWebhookCallRequestSchema = z.object({
  webhookId: z.string(),
  webhookCallId: z.string(),
});

export const ZResendWebhookCallResponseSchema = z.void();
