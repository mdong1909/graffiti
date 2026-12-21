import { TeamMemberRole } from '@graffiti/db/enums';
import { z } from 'zod';

export const ZCreateTeamGroupsRequestSchema = z.object({
  teamId: z.number(),
  groups: z.array(
    z.object({
      teamRole: z.nativeEnum(TeamMemberRole).describe('The team role to assign to the group'),
      organisationGroupId: z
        .string()
        .describe(
          'The ID of the organisation group to create the team group from. Members from the organisation group will be assigned automatically to this team group.',
        ),
    }),
  ),
});

export type TCreateTeamGroupsRequest = z.infer<typeof ZCreateTeamGroupsRequestSchema>;
