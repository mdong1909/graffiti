import { OrganisationMemberRole } from '@graffiti/db/enums';
import { z } from 'zod';

export const ZUpdateOrganisationMemberRequestSchema = z.object({
  organisationId: z.string(),
  organisationMemberId: z.string(),
  data: z.object({
    role: z.nativeEnum(OrganisationMemberRole),
  }),
});

export const ZUpdateOrganisationMemberResponseSchema = z.void();
