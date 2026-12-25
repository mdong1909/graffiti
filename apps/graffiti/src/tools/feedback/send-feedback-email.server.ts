import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const SEND_FEEDBACK_EMAIL_JOB_DEFINITION_ID = "send.feedback.email";

const SEND_FEEDBACK_EMAIL_JOB_DEFINITION_SCHEMA = z.object({
  feedbackId: z.string(),
  fileCount: z.number(),
});

export type TSendFeedbackEmailJobDefinition = z.infer<
  typeof SEND_FEEDBACK_EMAIL_JOB_DEFINITION_SCHEMA
>;

/** Emails one feedback with its files, once they are in. */
export const SEND_FEEDBACK_EMAIL_JOB_DEFINITION = {
  id: SEND_FEEDBACK_EMAIL_JOB_DEFINITION_ID,
  name: "Send Feedback Email",
  version: "1.0.0",
  trigger: {
    name: SEND_FEEDBACK_EMAIL_JOB_DEFINITION_ID,
    schema: SEND_FEEDBACK_EMAIL_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./send-feedback-email.handler.server");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_FEEDBACK_EMAIL_JOB_DEFINITION_ID,
  TSendFeedbackEmailJobDefinition
>;
