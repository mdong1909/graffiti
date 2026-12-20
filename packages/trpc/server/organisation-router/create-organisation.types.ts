import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

export const ZCreateOrganisationRequestSchema = z.object({
  name: ZNameSchema,
});

export const ZCreateOrganisationResponseSchema = z.void();

export type TCreateOrganisationResponse = z.infer<typeof ZCreateOrganisationResponseSchema>;
