import { isPrivateUrl } from '@graffiti/lib/server-only/webhooks/is-private-url';
import { URL_PATTERN } from '@graffiti/lib/types/name';
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from '@graffiti/lib/types/webhook-event';
import { z } from 'zod';

export const ZWebhookUrlSchema = z
  .string()
  .url()
  .refine((url) => !isPrivateUrl(url), {
    message: 'Webhook URL cannot point to a private or loopback address',
  })
  /*
   * Without this, values like "foo: bar" would be valid URLs.
   * Keep the same error message as the zod url() validator.
   */
  .refine((value) => URL_PATTERN.test(value), {
    message: 'Invalid url',
  });

export const ZCreateWebhookRequestSchema = z.object({
  webhookUrl: ZWebhookUrlSchema,
  events: z.array(z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES)).min(1, { message: 'Select at least one event' }),
  enabled: z.boolean(),
});

export const ZGetWebhookByIdRequestSchema = z.object({
  id: z.string(),
});

export const ZEditWebhookRequestSchema = ZCreateWebhookRequestSchema.extend({
  id: z.string(),
});

export const ZDeleteWebhookRequestSchema = z.object({
  id: z.string(),
});

export const ZTriggerTestWebhookRequestSchema = z.object({
  id: z.string(),
  event: z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES),
});
