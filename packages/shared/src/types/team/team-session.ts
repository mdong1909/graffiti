import { z } from "zod";

import { TeamMemberRole } from "../../records/enums.ts";
import { TeamEmailSchema, TeamSchema } from "../../records/rows.ts";

export const ZGetTeamsSessionResponseSchema = TeamSchema.pick({
  id: true,
  type: true,
  name: true,
  url: true,
  createdAt: true,
  updatedAt: true,
  avatarImageId: true,
  ownerUserId: true,
})
  .extend({
    currentTeamRole: z.nativeEnum(TeamMemberRole),
    teamEmail: TeamEmailSchema.pick({
      email: true,
    }).nullable(),
    preferences: z.object({
      aiFeaturesEnabled: z.boolean(),
    }),
  })
  .array();

export type TGetTeamsSessionResponse = z.infer<typeof ZGetTeamsSessionResponseSchema>;

export type TeamSession = TGetTeamsSessionResponse[number];
