import { z } from 'zod';

export const ZDeleteAdminTagRequestSchema = z.object({
  tagId: z.string(),
});

export const ZDeleteAdminTagResponseSchema = z.void();
