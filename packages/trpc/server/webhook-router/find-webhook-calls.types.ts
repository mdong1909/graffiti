import { WebhookCallStatus } from '@graffiti/db/enums';
import { WebhookCallSchema } from '@graffiti/db/zod';
import { ZFindResultResponse, ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from '@graffiti/lib/types/webhook-event';
import { z } from 'zod';

export const ZFindWebhookCallsRequestSchema = ZFindSearchParamsSchema.extend({
  webhookId: z.string(),
  status: z.nativeEnum(WebhookCallStatus).optional(),
  events: z
    .array(z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES))
    .optional()
    .refine((arr) => !arr || new Set(arr).size === arr.length, {
      message: 'Events must be unique',
    }),
});

export const ZFindWebhookCallsResponseSchema = ZFindResultResponse.extend({
  data: WebhookCallSchema.pick({
    webhookId: true,
    status: true,
    eventType: true,
    id: true,
    url: true,
    responseCode: true,
    createdAt: true,
  })
    .extend({
      requestBody: z.unknown(),
      responseHeaders: z.unknown().nullable(),
      responseBody: z.unknown().nullable(),
    })
    .array(),
});

export type TFindWebhookCallsResponse = z.infer<typeof ZFindWebhookCallsResponseSchema>;
