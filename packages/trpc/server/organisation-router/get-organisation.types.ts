import {
  OrganisationClaimSchema,
  OrganisationGlobalSettingsSchema,
  OrganisationMemberSchema,
  TeamSchema,
} from '@graffiti/db/zod';
import { ZOrganisationSchema } from '@graffiti/lib/types/organisation';
import { z } from 'zod';

export const ZGetOrganisationRequestSchema = z.object({
  organisationReference: z.string().describe('The ID or URL of the organisation.'),
});

export const ZGetOrganisationResponseSchema = ZOrganisationSchema.extend({
  organisationGlobalSettings: OrganisationGlobalSettingsSchema,
  organisationClaim: OrganisationClaimSchema,
  members: z.array(
    OrganisationMemberSchema.pick({
      id: true,
    }),
  ),
  teams: z.array(
    TeamSchema.pick({
      id: true,
      name: true,
      url: true,
      createdAt: true,
      avatarImageId: true,
      organisationId: true,
    }),
  ),
});

export type TGetOrganisationResponse = z.infer<typeof ZGetOrganisationResponseSchema>;
