import { ZNameSchema } from '@graffiti/lib/types/name';
import { zEmail } from '@graffiti/lib/utils/zod';
import { z } from 'zod';

export { ZTeamUrlSchema } from '@graffiti/lib/types/team-url';

export const ZCreateTeamEmailVerificationMutationSchema = z.object({
  teamId: z.number(),
  name: ZNameSchema,
  email: zEmail().trim().toLowerCase().min(1, 'Please enter a valid email.'),
});

export const ZDeleteTeamEmailMutationSchema = z.object({
  teamId: z.number(),
});

export const ZDeleteTeamEmailVerificationMutationSchema = z.object({
  teamId: z.number(),
});

export const ZUpdateTeamEmailMutationSchema = z.object({
  teamId: z.number(),
  data: z.object({
    name: ZNameSchema,
  }),
});

export const ZResendTeamEmailVerificationMutationSchema = z.object({
  teamId: z.number(),
});
