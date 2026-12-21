import { z } from 'zod';

export const ZDeleteUserRequestSchema = z.object({
  id: z.number().min(1),
});

export const ZDeleteUserResponseSchema = z.void();
