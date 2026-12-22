import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION_ID = "internal.send-signing-reminders-sweep";

const SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION_SCHEMA = z.object({});

export type TSendSigningRemindersSweepJobDefinition = z.infer<
  typeof SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION_SCHEMA
>;

export const SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION = {
  id: SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION_ID,
  name: "Send Signing Reminders Sweep",
  version: "1.0.0",
  trigger: {
    name: SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION_ID,
    schema: SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./send-signing-reminders-sweep.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION_ID,
  TSendSigningRemindersSweepJobDefinition
>;
