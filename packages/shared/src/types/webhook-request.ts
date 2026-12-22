import { z } from "zod";

import { isPrivateUrl } from "../utils/is-private-url.ts";
import { URL_PATTERN } from "./name.ts";
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from "./webhook-event.ts";

export const ZWebhookUrlSchema = z
  .string()
  .url()
  .refine((url) => !isPrivateUrl(url), {
    message: "Webhook URL cannot point to a private or loopback address",
  })
  /*
   * Without this, values like "foo: bar" would be valid URLs.
   * Keep the same error message as the zod url() validator.
   */
  .refine((value) => URL_PATTERN.test(value), {
    message: "Invalid url",
  });

/**
 * What a team webhook is made of, as the create and edit forms send it.
 */
export const ZWebhookDataSchema = z.object({
  webhookUrl: ZWebhookUrlSchema,
  events: z
    .array(z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES))
    .min(1, { message: "Select at least one event" }),
  enabled: z.boolean(),
});
