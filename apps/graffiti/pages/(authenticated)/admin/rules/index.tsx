import { ADMIN_RULE_MODES } from '@graffiti/lib/constants/admin-rules';
import { ADMIN_RULE_TRIGGERS } from '@graffiti/lib/constants/admin-rules';
import { ADMIN_RULE_MODE_MAP } from '@graffiti/lib/constants/admin-rules-translations';
import { IS_GRAFFITI_CLOUD } from '@graffiti/lib/constants/app';
import { ZAdminRuleModeSchema } from '@graffiti/lib/types/admin-rules';
import { trpc } from '@graffiti/trpc/react';
import { Button } from '@graffiti/ui/primitives/button';
import { RadioGroupSegmented, RadioGroupSegmentedItem } from '@graffiti/ui/primitives/radio-group';
import { Link } from '@void/react';
import { HistoryIcon, PlusIcon } from 'lucide-react';
import { useMemo } from 'react';

import { urlLiteral, useUrlFilters } from '~/client/use-url-filters';
import { AdminRuleTriggerFilter } from '~/components/general/admin-rules/admin-rule-trigger-filter';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminRulesTable } from '~/components/tables/admin-rules-table';

export default function AdminRulesPage() {
  const [{ mode, trigger }, setFilters] = useUrlFilters({
    mode: urlLiteral(ADMIN_RULE_MODES),
    trigger: urlLiteral(ADMIN_RULE_TRIGGERS),
  });

  const { data, isLoading, isLoadingError } = trpc.admin.rule.getMany.useQuery();

  // getMany returns every rule, so the filters and per mode counts are applied here. Memoised,
  // because the table recreates every cell when these arrays change, which closes an open row menu.
  const allRules = useMemo(() => data ?? [], [data]);

  const rules = useMemo(
    () =>
      allRules.filter(
        (rule) => (mode === null || rule.mode === mode) && (trigger === null || rule.trigger === trigger),
      ),
    [allRules, mode, trigger],
  );

  const allRuleIds = useMemo(() => allRules.map((rule) => rule.id), [allRules]);

  const hasFilters = mode !== null || trigger !== null;

  const totalCount = allRules.length;
  const visibleCount = rules.length;

  const onClearFilters = () => {
    setFilters({ mode: null, trigger: null });
  };

  if (!IS_GRAFFITI_CLOUD()) {
    return null;
  }

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Rules"
        subtitle="Run checks when something happens on the platform. Rules run top to bottom, and an enforced rule set to stop on match skips the rules below it."
      >
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/rules/events">
              <HistoryIcon className="mr-2 -ml-1 h-4 w-4" />
              Events
            </Link>
          </Button>

          <Button asChild>
            <Link href="/admin/rules/new">
              <PlusIcon className="mr-2 -ml-1 h-4 w-4" />
              Create rule
            </Link>
          </Button>
        </div>
      </SettingsHeader>

      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <RadioGroupSegmented
              value={mode ?? ALL_MODES_VALUE}
              onValueChange={(value) => setFilters({ mode: ZAdminRuleModeSchema.nullable().catch(null).parse(value) })}
              className="gap-1 p-1"
              aria-label="Filter by mode"
            >
              <RadioGroupSegmentedItem value={ALL_MODES_VALUE} className="px-3 py-1.5 text-[13px]">
                All <ModeCount count={totalCount} />
              </RadioGroupSegmentedItem>

              {ADMIN_RULE_MODES.map((value) => (
                <RadioGroupSegmentedItem key={value} value={value} className="px-3 py-1.5 text-[13px]">
                  {ADMIN_RULE_MODE_MAP[value]}{' '}
                  <ModeCount count={allRules.filter((rule) => rule.mode === value).length} />
                </RadioGroupSegmentedItem>
              ))}
            </RadioGroupSegmented>

            <AdminRuleTriggerFilter value={trigger} onChange={(value) => setFilters({ trigger: value })} />
          </div>

          <span className="text-[13px] text-muted-foreground">
            {data && (
              <>
                Showing {visibleCount} of {totalCount === 1 ? `${totalCount} rule` : `${totalCount} rules`}
              </>
            )}
          </span>
        </div>

        <AdminRulesTable
          rules={rules}
          allRuleIds={allRuleIds}
          isLoading={isLoading}
          isLoadingError={isLoadingError}
          hasFilters={hasFilters}
          onClearFilters={onClearFilters}
        />
      </div>
    </div>
  );
}

const ALL_MODES_VALUE = 'ALL';

const ModeCount = ({ count }: { count: number }) => (
  <span className="ml-0.5 font-normal text-muted-foreground tabular-nums">{count}</span>
);
