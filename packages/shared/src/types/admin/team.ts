import { z } from "zod";

import { TeamMemberRole } from "../../records/enums.ts";
import { ZNameSchema } from "../name.ts";
import { ZTeamUrlSchema } from "../team-url.ts";

/**
 * What an admin may change on a team.
 */
export const ZAdminTeamDataSchema = z.object({
  name: ZNameSchema.optional(),
  url: ZTeamUrlSchema.optional(),
});

export type TAdminTeamData = z.infer<typeof ZAdminTeamDataSchema>;

/**
 * The roles an admin can give a team member. `OWNER` is not a stored role: it transfers ownership.
 */
export const ZAdminTeamRoleSelectionSchema = z.enum([
  "OWNER",
  TeamMemberRole.ADMIN,
  TeamMemberRole.MANAGER,
  TeamMemberRole.MEMBER,
]);

export type TAdminTeamRoleSelection = z.infer<typeof ZAdminTeamRoleSelectionSchema>;
