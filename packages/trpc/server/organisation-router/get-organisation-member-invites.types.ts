import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { OrganisationMemberInviteSchema, OrganisationSchema } from '@graffiti/db/zod';
import { z } from 'zod';

export const ZGetOrganisationMemberInvitesRequestSchema = z.object({
  status: z.nativeEnum(OrganisationMemberInviteStatus).optional(),
});

export const ZGetOrganisationMemberInvitesResponseSchema = OrganisationMemberInviteSchema.pick({
  id: true,
  organisationId: true,
  email: true,
  createdAt: true,
  token: true,
})
  .extend({
    organisation: OrganisationSchema.pick({
      id: true,
      name: true,
      url: true,
      avatarImageId: true,
    }),
  })
  .array();

export type TGetOrganisationMemberInvitesResponse = z.infer<typeof ZGetOrganisationMemberInvitesResponseSchema>;
