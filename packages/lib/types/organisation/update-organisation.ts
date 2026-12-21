import { z } from 'zod';

import { ZTeamUrlSchema } from '@graffiti/lib/types/team/schema';
import { ZCreateOrganisationRequestSchema } from './create-organisation';

export const ZUpdateOrganisationRequestSchema = z.object({
  data: ZCreateOrganisationRequestSchema.pick({
    name: true,
  }).extend({
    url: ZTeamUrlSchema,
  }),
  organisationId: z.string(),
});
