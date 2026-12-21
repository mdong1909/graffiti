import type { AdminRuleMode } from '@graffiti/db/enums';
import { findAdminRuleMatches } from '@graffiti/lib/server-only/admin/find-admin-rule-matches';
import { getAdminRules, getAdminRulesByIds } from '@graffiti/lib/server-only/admin/get-admin-rules';
import type { AdminRuleListItem } from '@graffiti/lib/server-only/admin/get-admin-rules';
import type { TAdminRuleTrigger } from '@graffiti/lib/types/admin-rules';
import { dataView, list } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { adminType } from '../guard';
import { adminRuleMatchesPageId } from './page-ids';

/**
 * A rule with what the rules list and the rule page show beside it. `definition` and `exemptOrganisations` are
 * JSON text: fate would read their arrays as lists of records, and the list reads every rule's organisations
 * without a view per organisation.
 */
export type AdminRuleRecord = {
  id: string;
  name: string;
  description: string | null;
  trigger: TAdminRuleTrigger;
  mode: AdminRuleMode;
  stopOnMatch: boolean;
  priority: number;
  definition: string;
  exemptOrganisationIds: Array<string>;
  /**
   * The organisations behind `exemptOrganisationIds` (`id`, `name`, `url`). Organisations that no longer exist
   * are left out.
   */
  exemptOrganisations: string;
  matchCountLast7Days: number;
  /**
   * ISO times.
   */
  lastMatchedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const adminRuleDataView = dataView<AdminRuleRecord>('AdminRule')({
  id: true,
  name: true,
  description: true,
  trigger: true,
  mode: true,
  stopOnMatch: true,
  priority: true,
  definition: true,
  exemptOrganisationIds: true,
  exemptOrganisations: true,
  matchCountLast7Days: true,
  lastMatchedAt: true,
  createdAt: true,
  updatedAt: true,
});

export type AdminRule = Entity<typeof adminRuleDataView, 'AdminRule'>;

/**
 * Every rule, in the order the engine runs them. Not paged: reordering works on the full list.
 */
export type AdminRuleListRecord = {
  id: string;
  rules: Array<AdminRuleRecord>;
};

export const adminRuleListDataView = dataView<AdminRuleListRecord>('AdminRuleList')({
  id: true,
  rules: list(adminRuleDataView),
});

export type AdminRuleList = Entity<typeof adminRuleListDataView, 'AdminRuleList', { rules: Array<AdminRule> }>;

/**
 * One time a rule matched an event. The event snapshot is left out: it holds personal data and document content
 * the list never shows. `actionsRun` is JSON text.
 */
export type AdminRuleMatchRecord = {
  id: string;
  createdAt: string;
  mode: AdminRuleMode;
  trigger: TAdminRuleTrigger;
  actionsRun: string;
  ruleId: string;
  ruleName: string;
  actorUserId: number | null;
  actorUserEmail: string | null;
};

export const adminRuleMatchDataView = dataView<AdminRuleMatchRecord>('AdminRuleMatch')({
  id: true,
  createdAt: true,
  mode: true,
  trigger: true,
  actionsRun: true,
  ruleId: true,
  ruleName: true,
  actorUserId: true,
  actorUserEmail: true,
});

export type AdminRuleMatch = Entity<typeof adminRuleMatchDataView, 'AdminRuleMatch'>;

export type AdminRuleMatchesPageRecord = {
  id: string;
  matches: Array<AdminRuleMatchRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const adminRuleMatchesPageDataView = dataView<AdminRuleMatchesPageRecord>('AdminRuleMatchesPage')({
  id: true,
  matches: list(adminRuleMatchDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminRuleMatchesPage = Entity<
  typeof adminRuleMatchesPageDataView,
  'AdminRuleMatchesPage',
  { matches: Array<AdminRuleMatch> }
>;

const ADMIN_RULE_LIST_ID = 'all';

export const adminRuleType = adminType<AdminRuleRecord>({
  view: adminRuleDataView,
  byIds: async ({ ids }) => (await getAdminRulesByIds(ids)).map(toAdminRuleRecord),
  root: {
    name: 'adminRule',
    id: (_ctx, args) => (typeof args?.id === 'string' ? args.id : null),
  },
});

export const adminRuleListType = adminType<AdminRuleListRecord>({
  view: adminRuleListDataView,
  byIds: async ({ ids }) => {
    if (!ids.includes(ADMIN_RULE_LIST_ID)) {
      return [];
    }

    return [
      {
        id: ADMIN_RULE_LIST_ID,
        rules: (await getAdminRules()).map(toAdminRuleRecord),
      },
    ];
  },
  root: {
    name: 'adminRules',
    id: () => ADMIN_RULE_LIST_ID,
  },
});

export const adminRuleMatchType = adminType<AdminRuleMatchRecord>({
  view: adminRuleMatchDataView,
  byIds: async () => [],
});

export const adminRuleMatchesPageType = adminType<AdminRuleMatchesPageRecord>({
  view: adminRuleMatchesPageDataView,
  byIds: async ({ ids }) => {
    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = adminRuleMatchesPageId.parse(id);

        if (!filters) {
          return null;
        }

        const result = await findAdminRuleMatches(filters);

        return {
          id,
          matches: result.data.map(toAdminRuleMatchRecord),
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'adminRuleMatches',
    id: (_ctx, args) => adminRuleMatchesPageId.fromArgs(args),
  },
});

export const toAdminRuleRecord = (rule: AdminRuleListItem): AdminRuleRecord => ({
  id: rule.id,
  name: rule.name,
  description: rule.description,
  trigger: rule.trigger,
  mode: rule.mode,
  stopOnMatch: rule.stopOnMatch,
  priority: rule.priority,
  definition: JSON.stringify(rule.definition),
  exemptOrganisationIds: rule.exemptOrganisationIds,
  exemptOrganisations: JSON.stringify(rule.exemptOrganisations),
  matchCountLast7Days: rule.matchCountLast7Days,
  lastMatchedAt: rule.lastMatchedAt?.toISOString() ?? null,
  createdAt: rule.createdAt.toISOString(),
  updatedAt: rule.updatedAt.toISOString(),
});

const toAdminRuleMatchRecord = (
  match: Awaited<ReturnType<typeof findAdminRuleMatches>>['data'][number],
): AdminRuleMatchRecord => ({
  id: match.id,
  createdAt: match.createdAt.toISOString(),
  mode: match.mode,
  trigger: match.trigger,
  actionsRun: JSON.stringify(match.actionsRun),
  ruleId: match.rule.id,
  ruleName: match.rule.name,
  actorUserId: match.actorUser?.id ?? null,
  actorUserEmail: match.actorUser?.email ?? null,
});

export default [adminRuleType, adminRuleListType, adminRuleMatchType, adminRuleMatchesPageType];
