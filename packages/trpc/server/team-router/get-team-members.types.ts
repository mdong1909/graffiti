import { OrganisationMemberRole, TeamMemberRole } from '@graffiti/prisma/generated/types';
import OrganisationMemberSchema from '@graffiti/prisma/generated/zod/modelSchema/OrganisationMemberSchema';
import { z } from 'zod';

export const ZGetTeamMembersRequestSchema = z.object({
  teamId: z.number(),
});

export const ZGetTeamMembersResponseSchema = OrganisationMemberSchema.pick({
  id: true,
  createdAt: true,
  userId: true,
})
  .extend({
    teamRole: z.nativeEnum(TeamMemberRole),
    organisationRole: z.nativeEnum(OrganisationMemberRole),
    email: z.string(),
    name: z.string().nullable(),
    avatarImageId: z.string().nullable(),
  })
  .array();

export type TGetTeamMembersResponse = z.infer<typeof ZGetTeamMembersResponseSchema>;
