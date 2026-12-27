import { z } from "zod";

import { EstateMemberRole } from "../../records/enums.ts";
import { EstateMemberSchema } from "../../records/rows.ts";

const ZGetTeamMembersResponseSchema = EstateMemberSchema.pick({
  id: true,
  createdAt: true,
  userId: true,
})
  .extend({
    role: z.nativeEnum(EstateMemberRole),
    isAdmin: z.boolean(),
    email: z.string(),
    name: z.string().nullable(),
    avatarImageId: z.string().nullable(),
  })
  .array();

export type TGetTeamMembersResponse = z.infer<typeof ZGetTeamMembersResponseSchema>;
