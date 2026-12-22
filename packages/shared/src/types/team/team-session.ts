import { z } from "zod";

import { TeamMemberRole } from "../../records/enums.ts";
import { TeamEmailSchema, TeamSchema } from "../../records/rows.ts";

/**
 * The team a person works in, as the session holds it in the browser.
 */
export const ZTeamSessionSchema = TeamSchema.pick({
  id: true,
  name: true,
  createdAt: true,
  updatedAt: true,
  avatarImageId: true,
  ownerUserId: true,
}).extend({
  currentTeamRole: z.nativeEnum(TeamMemberRole),
  teamEmail: TeamEmailSchema.pick({
    email: true,
  }).nullable(),
  preferences: z.object({
    aiFeaturesEnabled: z.boolean(),
  }),
});

export type TeamSession = z.infer<typeof ZTeamSessionSchema>;
