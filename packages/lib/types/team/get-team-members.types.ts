import { TeamMemberRole } from "@graffiti/db/enums";
import { TeamMemberSchema } from "@graffiti/db/zod";
import { z } from "zod";

const ZGetTeamMembersResponseSchema = TeamMemberSchema.pick({
  id: true,
  createdAt: true,
  userId: true,
})
  .extend({
    teamRole: z.nativeEnum(TeamMemberRole),
    email: z.string(),
    name: z.string().nullable(),
    avatarImageId: z.string().nullable(),
  })
  .array();

export type TGetTeamMembersResponse = z.infer<typeof ZGetTeamMembersResponseSchema>;
