import { WebhookCallStatus } from "@graffiti/shared/records/enums.ts";
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from "@graffiti/shared/types/webhook-event.ts";
import { z } from "zod";

const ZWebhookCallsFiltersSchema = z.object({
  webhookId: z.string().min(1),
  page: z.number().int().min(1).catch(1),
  perPage: z.number().int().min(1).max(100).catch(20),
  status: z.nativeEnum(WebhookCallStatus).optional().catch(undefined),
  query: z.string().max(200).optional().catch(undefined),
  events: z
    .array(z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES))
    .optional()
    .catch(undefined)
    .transform((events) => (events && events.length > 0 ? [...new Set(events)].sort() : undefined)),
});

export type TWebhookCallsFilters = z.infer<typeof ZWebhookCallsFiltersSchema>;

/**
 * The id of the `WebhookCallsPage` the filters pick: the filters themselves, in a fixed order, so the same page
 * asked for twice is one record, and loading it by id needs nothing else.
 */
export const webhookCallsPageId = (args: unknown): string | null => {
  const parsed = ZWebhookCallsFiltersSchema.safeParse(args);

  if (!parsed.success) {
    return null;
  }

  const { webhookId, page, perPage, status, query, events } = parsed.data;

  return JSON.stringify([webhookId, page, perPage, status ?? null, query || null, events ?? null]);
};

export const parseWebhookCallsPageId = (id: string): TWebhookCallsFilters | null => {
  const ZPageIdSchema = z.tuple([
    z.string(),
    z.number(),
    z.number(),
    z.string().nullable(),
    z.string().nullable(),
    z.array(z.string()).nullable(),
  ]);

  const tuple = ZPageIdSchema.safeParse(decodeJson(id));

  if (!tuple.success) {
    return null;
  }

  const [webhookId, page, perPage, status, query, events] = tuple.data;

  const filters = ZWebhookCallsFiltersSchema.safeParse({
    webhookId,
    page,
    perPage,
    status: status ?? undefined,
    query: query ?? undefined,
    events: events ?? undefined,
  });

  return filters.success ? filters.data : null;
};

const decodeJson = (value: string) => {
  try {
    return z.json().parse(JSON.parse(value));
  } catch {
    return null;
  }
};
