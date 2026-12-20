import { z } from 'zod';

export const ZDeleteOrganisationMemberRequestSchema = z.object({
  organisationId: z.string(),
  organisationMemberId: z.string(),
});

export const ZDeleteOrganisationMemberResponseSchema = z.void();
