import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION_ID = "send.document.pending.email";

const SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION_SCHEMA = z.object({
  envelopeId: z.string(),
  recipientId: z.number(),
});

export type TSendDocumentPendingEmailJobDefinition = z.infer<
  typeof SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION_SCHEMA
>;

export const SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION = {
  id: SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION_ID,
  name: "Send Document Pending Email",
  version: "1.0.0",
  trigger: {
    name: SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION_ID,
    schema: SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./send-document-pending-email.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION_ID,
  TSendDocumentPendingEmailJobDefinition
>;
