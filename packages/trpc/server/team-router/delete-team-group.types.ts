import { z } from 'zod';

export const ZDeleteTeamGroupRequestSchema = z.object({
  teamId: z.number(),
  teamGroupId: z.string(),
});

export const ZDeleteTeamGroupResponseSchema = z.void();
