import { TeamMemberRole } from '@graffiti/db/enums';
import { TeamClaimSchema, TeamEmailSchema, TeamSchema } from '@graffiti/db/zod';
import { z } from 'zod';

export const ZGetTeamsSessionResponseSchema = TeamSchema.pick({
  id: true,
  type: true,
  name: true,
  url: true,
  createdAt: true,
  updatedAt: true,
  avatarImageId: true,
  ownerUserId: true,
})
  .extend({
    currentTeamRole: z.nativeEnum(TeamMemberRole),
    teamEmail: TeamEmailSchema.pick({
      email: true,
    }).nullable(),
    teamClaim: TeamClaimSchema.pick({
      id: true,
      originalSubscriptionClaimId: true,
      memberCount: true,
      recipientCount: true,
      envelopeItemCount: true,
      envelopeContentCount: true,
      envelopeContentImageCount: true,
      flags: true,
    }),
    preferences: z.object({
      aiFeaturesEnabled: z.boolean(),
    }),
  })
  .array();

export type TGetTeamsSessionResponse = z.infer<typeof ZGetTeamsSessionResponseSchema>;

export type TeamSession = TGetTeamsSessionResponse[number];
