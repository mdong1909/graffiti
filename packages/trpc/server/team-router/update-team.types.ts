import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

import { ZTeamUrlSchema } from './schema';

export const MAX_PROFILE_BIO_LENGTH = 256;

export const ZUpdateTeamRequestSchema = z.object({
  teamId: z.number(),
  data: z.object({
    name: ZNameSchema.optional(),
    url: ZTeamUrlSchema.optional(),
    profileBio: z
      .string()
      .max(MAX_PROFILE_BIO_LENGTH, {
        message: `Bio must be shorter than ${MAX_PROFILE_BIO_LENGTH + 1} characters`,
      })
      .optional(),
    profileEnabled: z.boolean().optional(),
  }),
});

export const ZUpdateTeamResponseSchema = z.void();
