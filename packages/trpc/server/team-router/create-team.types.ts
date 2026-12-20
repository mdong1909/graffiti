import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';
import { ZTeamUrlSchema } from './schema';

export const ZCreateTeamRequestSchema = z.object({
  organisationId: z.string(),
  teamName: ZNameSchema,
  teamUrl: ZTeamUrlSchema,
  inheritMembers: z
    .boolean()
    .describe(
      'Whether to automatically assign all current and future organisation members to the new team. Defaults to true.',
    ),
});

export const ZCreateTeamResponseSchema = z.void();

export type TCreateTeamRequest = z.infer<typeof ZCreateTeamRequestSchema>;
