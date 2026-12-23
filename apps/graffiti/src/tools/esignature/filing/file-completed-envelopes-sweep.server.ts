import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION_ID = "internal.file-completed-envelopes-sweep";

const FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION_SCHEMA = z.object({});

export type TFileCompletedEnvelopesSweepJobDefinition = z.infer<
  typeof FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION_SCHEMA
>;

export const FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION = {
  id: FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION_ID,
  name: "File Completed Envelopes Sweep",
  version: "1.0.0",
  trigger: {
    name: FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION_ID,
    schema: FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./file-completed-envelopes-sweep.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof FILE_COMPLETED_ENVELOPES_SWEEP_JOB_DEFINITION_ID,
  TFileCompletedEnvelopesSweepJobDefinition
>;
