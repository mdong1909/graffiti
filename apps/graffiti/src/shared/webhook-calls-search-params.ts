import { WebhookCallStatus } from "@graffiti/shared/records/enums.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from "@graffiti/shared/types/webhook-event.ts";
import { z } from "zod";

const ZWebhookCallsSearchParamsSchema = ZUrlSearchParamsSchema.extend({
  status: z.nativeEnum(WebhookCallStatus).optional().catch(undefined),
  events: z.preprocess(
    (value) => (typeof value === "string" && value.length > 0 ? value.split(",") : []),
    z.array(z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES)).optional().catch(undefined),
  ),
});

/**
 * The webhook logs table's filters, from the page's query: the same for the loader that prefetches the first
 * page and the table that reads it.
 */
export const parseWebhookCallsSearchParams = (searchParams: URLSearchParams) =>
  ZWebhookCallsSearchParamsSchema.parse(Object.fromEntries(searchParams));
