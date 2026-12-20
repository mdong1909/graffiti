import { z } from 'zod';

export const ZDeleteOrganisationGroupRequestSchema = z.object({
  organisationId: z.string(),
  groupId: z.string(),
});

export const ZDeleteOrganisationGroupResponseSchema = z.void();
