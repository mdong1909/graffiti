import { OrganisationClaimSchema } from '@graffiti/db/zod';
import { OrganisationSchema } from '@graffiti/db/zod';

export const ZOrganisationSchema = OrganisationSchema.pick({
  id: true,
  createdAt: true,
  updatedAt: true,
  type: true,
  name: true,
  url: true,
  avatarImageId: true,
  ownerUserId: true,
}).extend({
  organisationClaim: OrganisationClaimSchema.pick({
    id: true,
    createdAt: true,
    updatedAt: true,
    originalSubscriptionClaimId: true,
    teamCount: true,
    memberCount: true,
    recipientCount: true,
    envelopeItemCount: true,
    envelopeContentCount: true,
    envelopeContentImageCount: true,
    flags: true,
  }),
});
