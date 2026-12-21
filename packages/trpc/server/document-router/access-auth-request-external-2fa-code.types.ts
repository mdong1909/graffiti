import { z } from 'zod';

export const ZAccessAuthRequestExternal2FACodeRequestSchema = z.object({
  token: z.string().min(1),
});

export const ZAccessAuthRequestExternal2FACodeResponseSchema = z.object({
  expiresAt: z.date(),
});
