import { z } from 'zod';

import type { JobDefinition } from '../../client/_internal/job';

const SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION_ID = 'send.team-limits-updated.email';

const SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION_SCHEMA = z.object({
  teamId: z.number(),
});

export type TSendTeamLimitsUpdatedEmailJobDefinition = z.infer<
  typeof SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION_SCHEMA
>;

export const SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION = {
  id: SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION_ID,
  name: 'Send Team Limits Updated Email',
  version: '1.0.0',
  trigger: {
    name: SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION_ID,
    schema: SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import('./send-team-limits-updated-email.handler');

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof SEND_TEAM_LIMITS_UPDATED_EMAIL_JOB_DEFINITION_ID,
  TSendTeamLimitsUpdatedEmailJobDefinition
>;
