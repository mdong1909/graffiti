import { z } from 'zod';

export const ZEnableUserRequestSchema = z.object({
  id: z.number().min(1),
});

export const ZEnableUserResponseSchema = z.void();
