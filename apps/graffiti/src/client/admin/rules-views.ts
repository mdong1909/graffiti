import type { TAdminTagSubject } from '@graffiti/lib/types/admin/tags';
import { view } from 'react-fate';

import type {
  AdminResult,
  AdminRule,
  AdminRuleList,
  AdminRuleMatch,
  AdminRuleMatchesPage,
  AdminSubjectTags,
  AdminTag,
  AdminTagsPage,
} from '../../server/fate/server';

export const AdminResultView = view<AdminResult>()({
  id: true,
});

export const AdminRuleView = view<AdminRule>()({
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

export const AdminRuleListItemsView = {
  items: {
    node: AdminRuleView,
  },
} as const;

export const AdminRuleListView = view<AdminRuleList>()({
  id: true,
  rules: AdminRuleListItemsView,
});

/**
 * Every rule, in the order the engine runs them.
 */
export const adminRulesRequest = () =>
  ({
    adminRules: {
      view: AdminRuleListView,
    },
  }) as const;

/**
 * One rule, or null when it does not exist.
 */
export const adminRuleRequest = (id: string) =>
  ({
    adminRule: {
      args: {
        id,
      },
      view: AdminRuleView,
    },
  }) as const;

export const AdminRuleMatchView = view<AdminRuleMatch>()({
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

export const AdminRuleMatchListView = {
  items: {
    node: AdminRuleMatchView,
  },
} as const;

export const AdminRuleMatchesPageView = view<AdminRuleMatchesPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  matches: AdminRuleMatchListView,
});

/**
 * How many matches a rule's page shows at first.
 */
export const RULE_PAGE_MATCHES_PER_PAGE = 10;

export type TAdminRuleMatchesFilters = {
  query?: string;
  ruleId?: string;
  trigger?: string;
  mode?: string;
  period?: string;
  blockedOnly?: boolean;
  page?: number;
  perPage?: number;
};

/**
 * A page of rule matches, newest first.
 */
export const adminRuleMatchesRequest = ({
  query,
  ruleId,
  trigger,
  mode,
  period,
  blockedOnly,
  page,
  perPage,
}: TAdminRuleMatchesFilters) =>
  ({
    adminRuleMatches: {
      args: {
        query,
        ruleId,
        trigger,
        mode,
        period,
        blockedOnly,
        page,
        perPage,
      },
      view: AdminRuleMatchesPageView,
    },
  }) as const;

export const AdminTagView = view<AdminTag>()({
  id: true,
  type: true,
  description: true,
  userId: true,
  userEmail: true,
  organisationId: true,
  organisationName: true,
  createdByUserEmail: true,
  adminRuleId: true,
  adminRuleName: true,
  createdAt: true,
  updatedAt: true,
});

export const AdminTagListView = {
  items: {
    node: AdminTagView,
  },
} as const;

export const AdminSubjectTagsView = view<AdminSubjectTags>()({
  id: true,
  tags: AdminTagListView,
});

/**
 * Every tag on one user or one organisation, newest first.
 */
export const adminSubjectTagsRequest = (subject: TAdminTagSubject) =>
  ({
    adminSubjectTags: {
      args: subject,
      view: AdminSubjectTagsView,
    },
  }) as const;

export const AdminTagsPageView = view<AdminTagsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  tags: AdminTagListView,
});

export type TAdminTagsFilters = {
  query?: string;
  type?: string;
  subjectType?: string;
  source?: string;
  orderByColumn?: string;
  orderByDirection?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the tags table.
 */
export const adminTagsRequest = ({
  query,
  type,
  subjectType,
  source,
  orderByColumn,
  orderByDirection,
  page,
  perPage,
}: TAdminTagsFilters) =>
  ({
    adminTags: {
      args: {
        query,
        type,
        subjectType,
        source,
        orderByColumn,
        orderByDirection,
        page,
        perPage,
      },
      view: AdminTagsPageView,
    },
  }) as const;
