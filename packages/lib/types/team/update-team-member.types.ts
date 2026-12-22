import { TeamMemberRole } from "@graffiti/db/enums";
import { z } from "zod";

export const ZUpdateTeamMemberRequestSchema = z.object({
  teamId: z.number(),
  memberId: z.string(),
  data: z.object({
    role: z.nativeEnum(TeamMemberRole),
  }),
});

export type TUpdateTeamMemberRequest = z.infer<typeof ZUpdateTeamMemberRequestSchema>;
