import { TeamMemberRole } from '@prisma/client';
import { z } from 'zod';

export const ZUpdateTeamMemberRequestSchema = z.object({
  teamId: z.number(),
  memberId: z.string(),
  data: z.object({
    role: z.nativeEnum(TeamMemberRole),
  }),
});

export const ZUpdateTeamMemberResponseSchema = z.void();
