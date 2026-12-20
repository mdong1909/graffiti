import { z } from 'zod';

export const ZDeleteOrganisationRequestSchema = z.object({
  organisationId: z.string(),
});

export const ZDeleteOrganisationResponseSchema = z.void();
