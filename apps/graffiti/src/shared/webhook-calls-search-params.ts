import { WebhookCallStatus } from '@graffiti/db/enums';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from '@graffiti/lib/types/webhook-event';
import { z } from 'zod';

const ZWebhookCallsSearchParamsSchema = ZUrlSearchParamsSchema.extend({
  status: z.nativeEnum(WebhookCallStatus).optional().catch(undefined),
  events: z.preprocess(
    (value) => (typeof value === 'string' && value.length > 0 ? value.split(',') : []),
    z.array(z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES)).optional().catch(undefined),
  ),
});

/**
 * The webhook logs table's filters, from the page's query: the same for the loader that prefetches the first
 * page and the table that reads it.
 */
export const parseWebhookCallsSearchParams = (searchParams: URLSearchParams) =>
  ZWebhookCallsSearchParamsSchema.parse(Object.fromEntries(searchParams));
