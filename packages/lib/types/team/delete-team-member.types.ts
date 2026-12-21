import { z } from 'zod';

export const ZDeleteTeamMemberRequestSchema = z.object({
  teamId: z.number().describe('The ID of the team to remove the member from.'),
  memberId: z.string().describe('The ID of the member to remove from the team.'),
});

export type TDeleteTeamMemberRequest = z.infer<typeof ZDeleteTeamMemberRequestSchema>;
