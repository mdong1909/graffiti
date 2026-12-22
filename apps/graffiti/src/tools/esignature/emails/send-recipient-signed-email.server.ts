import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_ID = "send.recipient.signed.email";

const SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_SCHEMA = z.object({
  envelopeId: z.string(),
  recipientId: z.number(),
});

export type TSendRecipientSignedEmailJobDefinition = z.infer<
  typeof SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_SCHEMA
>;

export const SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION = {
  id: SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_ID,
  name: "Send Recipient Signed Email",
  version: "1.0.0",
  trigger: {
    name: SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_ID,
    schema: SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./send-recipient-signed-email.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_ID,
  z.infer<typeof SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION_SCHEMA>
>;
