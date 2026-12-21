import { AdminRuleSchema } from '@graffiti/db/zod';
import { z } from 'zod';

import { ZCreateAdminRuleRequestSchema } from './create-admin-rule.types';

export const ZUpdateAdminRuleRequestSchema = z.object({
  ruleId: z.string(),
  data: ZCreateAdminRuleRequestSchema.partial(),
});

export const ZUpdateAdminRuleResponseSchema = AdminRuleSchema;
