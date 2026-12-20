import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { ZFindResultResponse, ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { OrganisationMemberInviteSchema } from '@graffiti/prisma/generated/zod/modelSchema/OrganisationMemberInviteSchema';
import { z } from 'zod';

export const ZFindOrganisationMemberInvitesRequestSchema = ZFindSearchParamsSchema.extend({
  organisationId: z.string(),
  status: z.nativeEnum(OrganisationMemberInviteStatus).optional(),
});

export const ZFindOrganisationMemberInvitesResponseSchema = ZFindResultResponse.extend({
  data: OrganisationMemberInviteSchema.pick({
    id: true,
    organisationId: true,
    email: true,
    createdAt: true,
    organisationRole: true,
    status: true,
  }).array(),
});

export type TFindOrganisationMemberInvitesResponse = z.infer<typeof ZFindOrganisationMemberInvitesResponseSchema>;
