import { z } from "zod";

import { ZWebhookUrlSchema } from "./webhook-request";

export const ZExternal2FAEndpointDataSchema = z.object({
  webhookUrl: ZWebhookUrlSchema,
});
