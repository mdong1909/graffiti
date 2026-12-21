import { z } from 'zod';

export const ZDeleteAdminRuleRequestSchema = z.object({
  ruleId: z.string(),
});

export const ZDeleteAdminRuleResponseSchema = z.void();
