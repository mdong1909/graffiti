import { z } from 'zod';

export const ZReorderAdminRulesRequestSchema = z.object({
  ruleIds: z.array(z.string()).min(1),
});

export const ZReorderAdminRulesResponseSchema = z.void();
