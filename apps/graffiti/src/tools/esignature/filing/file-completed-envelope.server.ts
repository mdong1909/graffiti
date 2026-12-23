import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const FILE_COMPLETED_ENVELOPE_JOB_DEFINITION_ID = "internal.file-completed-envelope";

const FILE_COMPLETED_ENVELOPE_JOB_DEFINITION_SCHEMA = z.object({
  envelopeId: z.string(),
});

export type TFileCompletedEnvelopeJobDefinition = z.infer<
  typeof FILE_COMPLETED_ENVELOPE_JOB_DEFINITION_SCHEMA
>;

export const FILE_COMPLETED_ENVELOPE_JOB_DEFINITION = {
  id: FILE_COMPLETED_ENVELOPE_JOB_DEFINITION_ID,
  name: "File Completed Envelope",
  version: "1.0.0",
  trigger: {
    name: FILE_COMPLETED_ENVELOPE_JOB_DEFINITION_ID,
    schema: FILE_COMPLETED_ENVELOPE_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./file-completed-envelope.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof FILE_COMPLETED_ENVELOPE_JOB_DEFINITION_ID,
  TFileCompletedEnvelopeJobDefinition
>;
