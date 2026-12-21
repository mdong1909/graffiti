import { z } from 'zod';

import { ZAdminRuleDefinitionSchema, ZAdminRuleModeSchema, ZAdminRuleTriggerSchema } from '../admin-rules';
import { ZFindSearchParamsSchema } from '../search-params';

export const ZCreateAdminRuleInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).nullable(),
  trigger: ZAdminRuleTriggerSchema,
  mode: ZAdminRuleModeSchema,
  stopOnMatch: z.boolean(),
  definition: ZAdminRuleDefinitionSchema,
  exemptOrganisationIds: z.array(z.string()).max(100).default([]),
});

export type TCreateAdminRuleInput = z.infer<typeof ZCreateAdminRuleInputSchema>;

export const ZUpdateAdminRuleInputSchema = z.object({
  ruleId: z.string(),
  data: ZCreateAdminRuleInputSchema.partial(),
});

export type TUpdateAdminRuleInput = z.infer<typeof ZUpdateAdminRuleInputSchema>;

export const ZDeleteAdminRuleInputSchema = z.object({
  ruleId: z.string(),
});

export const ZReorderAdminRulesInputSchema = z.object({
  ruleIds: z.array(z.string()).min(1),
});

export const ZAdminRuleMatchPeriodSchema = z.enum(['24h', '7d', '30d']);

export type TAdminRuleMatchPeriod = z.infer<typeof ZAdminRuleMatchPeriodSchema>;

const ZFindAdminRuleMatchesInputSchema = ZFindSearchParamsSchema.extend({
  ruleId: z.string().optional(),
  trigger: ZAdminRuleTriggerSchema.optional(),
  mode: ZAdminRuleModeSchema.optional(),
  period: ZAdminRuleMatchPeriodSchema.optional(),
  /**
   * Only matches where an enforced rule blocked the event.
   */
  blockedOnly: z.boolean().optional(),
});

export type TFindAdminRuleMatchesInput = z.infer<typeof ZFindAdminRuleMatchesInputSchema>;
