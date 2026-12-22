import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const ADMIN_DELETE_TEAM_JOB_DEFINITION_ID = "internal.admin-delete-team";

const ADMIN_DELETE_TEAM_JOB_DEFINITION_SCHEMA = z.object({
  teamId: z.number(),
  /**
   * Whether to email the team owner notifying them of the deletion.
   */
  sendEmailToOwner: z.boolean(),
  /**
   * The id of the admin user who requested the deletion (for audit/logging).
   */
  requestedByUserId: z.number(),
});

export type TAdminDeleteTeamJobDefinition = z.infer<typeof ADMIN_DELETE_TEAM_JOB_DEFINITION_SCHEMA>;

export const ADMIN_DELETE_TEAM_JOB_DEFINITION = {
  id: ADMIN_DELETE_TEAM_JOB_DEFINITION_ID,
  name: "Admin Delete Team",
  version: "1.0.0",
  trigger: {
    name: ADMIN_DELETE_TEAM_JOB_DEFINITION_ID,
    schema: ADMIN_DELETE_TEAM_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ payload, io }) => {
    const handler = await import("./admin-delete-team.handler");

    await handler.run({ payload, io });
  },
} as const satisfies JobDefinition<
  typeof ADMIN_DELETE_TEAM_JOB_DEFINITION_ID,
  TAdminDeleteTeamJobDefinition
>;
