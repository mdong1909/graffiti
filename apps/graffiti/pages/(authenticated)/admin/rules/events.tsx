import { useDebouncedValue } from '@graffiti/lib/client-only/hooks/use-debounced-value';
import { ADMIN_RULE_MODES } from '@graffiti/lib/constants/admin-rules';
import { ADMIN_RULE_MODE_MAP } from '@graffiti/lib/constants/admin-rules-translations';
import { IS_GRAFFITI_CLOUD } from '@graffiti/lib/constants/app';
import { ZAdminRuleModeSchema } from '@graffiti/lib/types/admin-rules';
import { ZAdminRuleMatchPeriodSchema } from '@graffiti/lib/types/admin/rules';
import { Input } from '@graffiti/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { Switch } from '@graffiti/ui/primitives/switch';
import { ListFilterIcon, ShieldBanIcon, WorkflowIcon } from 'lucide-react';
import { useListView, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';

import { ADMIN_RULE_EVENTS_URL_FILTERS, toAdminRuleEventsFilters } from '~/client/admin/rule-events-filters';
import {
  AdminRuleListItemsView,
  AdminRuleListView,
  AdminRuleView,
  adminRulesRequest,
} from '~/client/admin/rules-views';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { useUrlFilters } from '~/client/use-url-filters';
import { AdminRuleModeBadge } from '~/components/general/admin-rules/admin-rule-badges';
import { AdminRuleTriggerFilter } from '~/components/general/admin-rules/admin-rule-trigger-filter';
import { FilterPill } from '~/components/general/filter-pill';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminRuleMatchesTable } from '~/components/tables/admin-rule-matches-table';

import type { Props } from './events.server';

const ALL_TIME_VALUE = 'all';

export default function AdminRuleEventsPage(page: Props) {
  if (!IS_GRAFFITI_CLOUD()) {
    return null;
  }

  return (
    <AppFatePage {...page} record="admin-rule-events">
      {(mode) => <AdminRuleEventsPageContent mode={mode} />}
    </AppFatePage>
  );
}

const AdminRuleEventsPageContent = ({ mode }: { mode: FatePageMode }) => {
  const [filters, setFilters] = useUrlFilters(ADMIN_RULE_EVENTS_URL_FILTERS);

  const debouncedQuery = useDebouncedValue(filters.query, 500);

  // Rule names for the rule filter.
  const { adminRules: ruleListRef } = usePageRequest(adminRulesRequest(), { mode });
  const ruleList = useView(AdminRuleListView, ruleListRef);
  const [items = []] = useListView(AdminRuleListItemsView, ruleList?.rules);
  const rules = useViews(
    AdminRuleView,
    items.map(({ node }) => node),
  );

  const hasFilters =
    filters.query !== '' ||
    filters.ruleId !== null ||
    filters.trigger !== null ||
    filters.mode !== null ||
    filters.period !== null ||
    filters.blockedOnly;

  const onClearFilters = () => {
    setFilters({
      query: '',
      ruleId: null,
      trigger: null,
      mode: null,
      period: null,
      blockedOnly: false,
      page: 1,
    });
  };

  const selectedRule = rules.find((rule) => rule.id === filters.ruleId) ?? null;

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Rule events"
        subtitle="Every time a rule matched an event, including monitor mode evaluations that took no action."
      />

      <div className="mt-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            type="search"
            className="sm:max-w-xs"
            placeholder="Search by user name or email"
            value={filters.query}
            onChange={(event) =>
              setFilters({ query: event.target.value, page: 1 }, { history: 'replace', debounceMs: 300 })
            }
          />

          <Select
            value={filters.period ?? ALL_TIME_VALUE}
            onValueChange={(value) =>
              setFilters({ period: ZAdminRuleMatchPeriodSchema.nullable().catch(null).parse(value), page: 1 })
            }
          >
            <SelectTrigger className="text-muted-foreground sm:w-[180px]" aria-label="Period">
              <SelectValue />
            </SelectTrigger>

            <SelectContent position="popper">
              <SelectItem value={ALL_TIME_VALUE}>All time</SelectItem>
              <SelectItem value="24h">Last 24 hours</SelectItem>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterPill
            icon={WorkflowIcon}
            label="Rule"
            value={filters.ruleId}
            onChange={(value) => setFilters({ ruleId: value, page: 1 })}
            selectedLabel={selectedRule?.name}
            enableSearch
            searchPlaceholder="Search rules"
            options={rules.map((rule) => ({
              value: rule.id,
              label: rule.name,
            }))}
          />

          <AdminRuleTriggerFilter
            value={filters.trigger}
            onChange={(value) => setFilters({ trigger: value, page: 1 })}
          />

          <FilterPill
            icon={ListFilterIcon}
            label="Mode"
            value={filters.mode}
            onChange={(value) =>
              setFilters({ mode: ZAdminRuleModeSchema.nullable().catch(null).parse(value), page: 1 })
            }
            selectedLabel={filters.mode && <AdminRuleModeBadge mode={filters.mode} />}
            // Disabled rules are never evaluated, so no match has that mode.
            options={ADMIN_RULE_MODES.filter((value) => value !== 'DISABLED').map((value) => ({
              value,
              label: ADMIN_RULE_MODE_MAP[value],
            }))}
          />

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Switch
              checked={filters.blockedOnly}
              onCheckedChange={(checked) => setFilters({ blockedOnly: checked, page: 1 })}
            />
            <ShieldBanIcon className="h-4 w-4 text-muted-foreground" />
            Blocked only
          </label>
        </div>

        <AdminRuleMatchesTable
          showRule
          filters={toAdminRuleEventsFilters({
            ...filters,
            query: debouncedQuery,
          })}
          onPaginationChange={(page, perPage) => setFilters({ page, perPage })}
          hasFilters={hasFilters}
          onClearFilters={onClearFilters}
        />
      </div>
    </div>
  );
};
