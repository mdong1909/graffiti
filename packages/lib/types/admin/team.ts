import { TeamMemberRole } from "@graffiti/db/enums";
import { z } from "zod";

import { ZNameSchema } from "../name";
import { ZTeamUrlSchema } from "../team-url";
import { ZSubscriptionClaimDataSchema } from "./subscription-claim";

/**
 * What an admin may change on a team: its details, its claims, and the claim it inherits flags from.
 */
export const ZAdminTeamDataSchema = z.object({
  name: ZNameSchema.optional(),
  url: ZTeamUrlSchema.optional(),
  claims: ZSubscriptionClaimDataSchema.omit({
    name: true,
  }).optional(),
  originalSubscriptionClaimId: z.string().optional(),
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
