import { ZAdminRuleActionRunsSchema, ZAdminRuleDefinitionSchema } from '@graffiti/lib/types/admin-rules';
import type { TAdminRuleDefinition, TAdminRuleMode, TAdminRuleTrigger } from '@graffiti/lib/types/admin-rules';
import { z } from 'zod';

const ZAdminRuleOrganisationItemsSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    url: z.string(),
  })
  .array();

type AdminRuleOrganisationItem = z.infer<typeof ZAdminRuleOrganisationItemsSchema>[number];

/**
 * A rule as the rules list, the rule page and the rule form use it: dates as dates and the JSON text fate carries
 * parsed back.
 */
export type AdminRuleItem = {
  id: string;
  name: string;
  description: string | null;
  trigger: TAdminRuleTrigger;
  mode: TAdminRuleMode;
  stopOnMatch: boolean;
  definition: TAdminRuleDefinition;
  exemptOrganisations: Array<AdminRuleOrganisationItem>;
  matchCountLast7Days: number;
  lastMatchedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type AdminRuleRecordFields = Omit<
  AdminRuleItem,
  'definition' | 'exemptOrganisations' | 'lastMatchedAt' | 'createdAt' | 'updatedAt'
> & {
  definition: string;
  exemptOrganisations: string;
  lastMatchedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const toAdminRuleItem = (rule: AdminRuleRecordFields): AdminRuleItem => ({
  id: rule.id,
  name: rule.name,
  description: rule.description,
  trigger: rule.trigger,
  mode: rule.mode,
  stopOnMatch: rule.stopOnMatch,
  definition: ZAdminRuleDefinitionSchema.parse(JSON.parse(rule.definition)),
  exemptOrganisations: ZAdminRuleOrganisationItemsSchema.parse(JSON.parse(rule.exemptOrganisations)),
  matchCountLast7Days: rule.matchCountLast7Days,
  lastMatchedAt: rule.lastMatchedAt ? new Date(rule.lastMatchedAt) : null,
  createdAt: new Date(rule.createdAt),
  updatedAt: new Date(rule.updatedAt),
});

export const parseAdminRuleActionRuns = (actionsRun: string) =>
  ZAdminRuleActionRunsSchema.parse(JSON.parse(actionsRun));
