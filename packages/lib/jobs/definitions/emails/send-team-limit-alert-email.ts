import { z } from "zod";

import type { JobDefinition } from "../../client/_internal/job";

const SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION_ID = "send.team-limit-alert.email";

const SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION_SCHEMA = z.object({
  teamId: z.number(),
  counter: z.enum(["document", "email", "api"]),
  kind: z.enum(["rateLimit", "quota", "quotaNearing"]),
  period: z.string(),
});

export type TSendTeamLimitAlertEmailJobDefinition = z.infer<
  typeof SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION_SCHEMA
>;

export const SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION = {
  id: SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION_ID,
  name: "Send Team Limit Alert Email",
  version: "1.0.0",
  trigger: {
    name: SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION_ID,
    schema: SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./send-team-limit-alert-email.handler");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_TEAM_LIMIT_ALERT_EMAIL_JOB_DEFINITION_ID,
  TSendTeamLimitAlertEmailJobDefinition
>;
