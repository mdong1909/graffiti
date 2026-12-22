import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { ZRequestMetadataSchema } from "@graffiti/shared/extract-request-metadata.ts";
import { z } from "zod";

const SEND_SIGNING_EMAIL_JOB_DEFINITION_ID = "send.signing.requested.email";

const SEND_SIGNING_EMAIL_JOB_DEFINITION_SCHEMA = z.object({
  userId: z.number(),
  envelopeId: z.string(),
  recipientId: z.number(),
  requestMetadata: ZRequestMetadataSchema.optional(),
});

export type TSendSigningEmailJobDefinition = z.infer<
  typeof SEND_SIGNING_EMAIL_JOB_DEFINITION_SCHEMA
>;

export const SEND_SIGNING_EMAIL_JOB_DEFINITION = {
  id: SEND_SIGNING_EMAIL_JOB_DEFINITION_ID,
  name: "Send Signing Email",
  version: "1.0.0",
  trigger: {
    name: SEND_SIGNING_EMAIL_JOB_DEFINITION_ID,
    schema: SEND_SIGNING_EMAIL_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./send-signing-email.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_SIGNING_EMAIL_JOB_DEFINITION_ID,
  TSendSigningEmailJobDefinition
>;
