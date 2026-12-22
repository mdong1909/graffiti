import { z } from "zod";

import { TeamMemberRole } from "../../records/enums.ts";

export const ZUpdateTeamMemberRequestSchema = z.object({
  teamId: z.number(),
  memberId: z.string(),
  data: z.object({
    role: z.nativeEnum(TeamMemberRole),
  }),
});

export type TUpdateTeamMemberRequest = z.infer<typeof ZUpdateTeamMemberRequestSchema>;
