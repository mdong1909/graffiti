import { z } from 'zod';

export const ZAccessAuthRequest2FAEmailRequestSchema = z.object({
  token: z.string().min(1),
});

export const ZAccessAuthRequest2FAEmailResponseSchema = z.object({
  success: z.boolean(),
  expiresAt: z.date(),
});
