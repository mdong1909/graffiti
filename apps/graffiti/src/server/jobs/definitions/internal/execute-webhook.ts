import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { ZWebhookDocumentEventSchema } from "@graffiti/shared/types/webhook-payload.ts";
import { z } from "zod";

const EXECUTE_WEBHOOK_JOB_DEFINITION_ID = "internal.execute-webhook";

const EXECUTE_WEBHOOK_JOB_DEFINITION_SCHEMA = z.object({
  webhookId: z.string(),
  event: ZWebhookDocumentEventSchema,
});

export type TExecuteWebhookJobDefinition = z.infer<typeof EXECUTE_WEBHOOK_JOB_DEFINITION_SCHEMA>;

export const EXECUTE_WEBHOOK_JOB_DEFINITION = {
  id: EXECUTE_WEBHOOK_JOB_DEFINITION_ID,
  name: "Execute Webhook",
  version: "1.0.0",
  trigger: {
    name: EXECUTE_WEBHOOK_JOB_DEFINITION_ID,
    schema: EXECUTE_WEBHOOK_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./execute-webhook.handler");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof EXECUTE_WEBHOOK_JOB_DEFINITION_ID,
  TExecuteWebhookJobDefinition
>;
