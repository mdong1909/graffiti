import { z } from 'zod';

export const ZDisableUserRequestSchema = z.object({
  id: z.number().min(1),
});

export const ZDisableUserResponseSchema = z.void();
