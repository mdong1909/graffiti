import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

export const ZCreateUserRequestSchema = z.object({
  email: z.string().email().min(1),
  name: ZNameSchema,
});

export const ZCreateUserResponseSchema = z.object({
  userId: z.number(),
});
