import {
  OrganisationClaimSchema,
  OrganisationGlobalSettingsSchema,
  OrganisationGroupMemberSchema,
  OrganisationGroupSchema,
  OrganisationMemberSchema,
  OrganisationMonthlyStatSchema,
  TeamSchema,
  UserSchema,
} from '@graffiti/db/zod';
import { ZOrganisationSchema } from '@graffiti/lib/types/organisation';
import { z } from 'zod';

export const ZGetAdminOrganisationRequestSchema = z.object({
  organisationId: z.string(),
});

export const ZGetAdminOrganisationResponseSchema = ZOrganisationSchema.extend({
  organisationGlobalSettings: OrganisationGlobalSettingsSchema,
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
  members: OrganisationMemberSchema.extend({
    user: UserSchema.pick({
      id: true,
      email: true,
      name: true,
    }),
    organisationGroupMembers: z.array(
      OrganisationGroupMemberSchema.pick({
        id: true,
        groupId: true,
      }).extend({
        group: OrganisationGroupSchema.pick({
          id: true,
          type: true,
          organisationRole: true,
        }),
      }),
    ),
  }).array(),
  organisationClaim: OrganisationClaimSchema,
  monthlyStats: z.array(
    OrganisationMonthlyStatSchema.pick({
      period: true,
      documentCount: true,
      emailCount: true,
      apiCount: true,
      emailReports: true,
    }),
  ),
});

export type TGetAdminOrganisationResponse = z.infer<typeof ZGetAdminOrganisationResponseSchema>;
