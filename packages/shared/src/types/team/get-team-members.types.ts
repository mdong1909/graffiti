import { z } from "zod";

import { TeamMemberRole } from "../../records/enums.ts";
import { TeamMemberSchema } from "../../records/rows.ts";

const ZGetTeamMembersResponseSchema = TeamMemberSchema.pick({
  id: true,
  createdAt: true,
  userId: true,
})
  .extend({
    role: z.nativeEnum(TeamMemberRole),
    isAdmin: z.boolean(),
    email: z.string(),
    name: z.string().nullable(),
    avatarImageId: z.string().nullable(),
  })
  .array();

export type TGetTeamMembersResponse = z.infer<typeof ZGetTeamMembersResponseSchema>;
