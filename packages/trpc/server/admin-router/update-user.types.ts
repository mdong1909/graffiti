import { ZNameSchema } from '@graffiti/lib/types/name';
import { zEmail } from '@graffiti/lib/utils/zod';
import { z } from 'zod';

export const ZUpdateUserRequestSchema = z.object({
  id: z.number().min(1),
  name: ZNameSchema.nullish(),
  email: zEmail().optional(),
  role: z.enum(['admin', 'user']).optional(),
});

export const ZUpdateUserResponseSchema = z.void();
