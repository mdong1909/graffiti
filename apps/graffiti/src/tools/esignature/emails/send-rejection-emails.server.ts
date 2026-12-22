import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION_ID = "send.signing.rejected.emails";

const SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION_SCHEMA = z.object({
  envelopeId: z.string(),
  recipientId: z.number(),
});

export type TSendSigningRejectionEmailsJobDefinition = z.infer<
  typeof SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION_SCHEMA
>;

export const SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION = {
  id: SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION_ID,
  name: "Send Rejection Emails",
  version: "1.0.0",
  trigger: {
    name: SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION_ID,
    schema: SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./send-rejection-emails.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION_ID,
  TSendSigningRejectionEmailsJobDefinition
>;
