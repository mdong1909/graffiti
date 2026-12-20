import { TeamMemberRole } from '@prisma/client';
import { z } from 'zod';

export const ZUpdateTeamGroupRequestSchema = z.object({
  id: z.string(),
  data: z.object({
    teamRole: z.nativeEnum(TeamMemberRole),
  }),
});

export const ZUpdateTeamGroupResponseSchema = z.void();

export type TUpdateTeamGroupRequest = z.infer<typeof ZUpdateTeamGroupRequestSchema>;
