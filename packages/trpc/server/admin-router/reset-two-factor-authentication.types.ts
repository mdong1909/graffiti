import { z } from 'zod';

export const ZResetTwoFactorRequestSchema = z.object({
  userId: z.number(),
});

export const ZResetTwoFactorResponseSchema = z.void();
