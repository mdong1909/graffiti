import { z } from 'zod';

export const ZDeleteTeamGroupRequestSchema = z.object({
  teamId: z.number(),
  teamGroupId: z.string(),
});

export type TDeleteTeamGroupRequest = z.infer<typeof ZDeleteTeamGroupRequestSchema>;
