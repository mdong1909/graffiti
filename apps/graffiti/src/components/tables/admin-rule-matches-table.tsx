import {
  ADMIN_RULE_ACTION_MAP,
  ADMIN_RULE_ACTION_RUN_STATUS_MAP,
} from '@graffiti/lib/constants/admin-rules-translations';
import type {
  TAdminRuleActionRunStatus,
  TAdminRuleActionRuns,
  TAdminRuleMode,
  TAdminRuleTrigger,
} from '@graffiti/lib/types/admin-rules';
import { Badge } from '@graffiti/ui/primitives/badge';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Link } from '@void/react';
import { LoaderIcon } from 'lucide-react';
import { DateTime } from 'luxon';
import { useDeferredValue, useMemo } from 'react';
import { useListView, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { parseAdminRuleActionRuns } from '~/client/admin/admin-rule-record';
import {
  AdminRuleMatchListView,
  AdminRuleMatchesPageView,
  AdminRuleMatchView,
  adminRuleMatchesRequest,
} from '~/client/admin/rules-views';
import type { TAdminRuleMatchesFilters } from '~/client/admin/rules-views';
import { AdminRuleModeBadge, AdminRuleTriggerBadge } from '~/components/general/admin-rules/admin-rule-badges';

export type AdminRuleMatchesTableProps = {
  filters: TAdminRuleMatchesFilters;
  onPaginationChange: (page: number, perPage: number) => void;
  /**
   * Shows the rule and trigger columns. Off when the table already lives on a rule's page.
   */
  showRule?: boolean;
  hasFilters?: boolean;
  onClearFilters?: () => void;
};

export const AdminRuleMatchesTable = ({
  filters,
  onPaginationChange,
  showRule = false,
  hasFilters,
  onClearFilters,
}: AdminRuleMatchesTableProps) => {
  const filtersKey = JSON.stringify(filters);
  const request = useMemo(() => adminRuleMatchesRequest(filters), [filtersKey]);

  // Keeps the current page on screen while the next one loads, rather than suspending the whole page.
  const deferredRequest = useDeferredValue(request);
  const isLoadingNextPage = deferredRequest !== request;

  const { adminRuleMatches: matchesPageRef } = usePageRequest(deferredRequest);
  const matchesPage = useView(AdminRuleMatchesPageView, matchesPageRef);
  const [items = []] = useListView(AdminRuleMatchListView, matchesPage?.matches);
  const matchRecords = useViews(
    AdminRuleMatchView,
    items.map(({ node }) => node),
  );

  const matches = useMemo(
    (): Array<AdminRuleMatchRow> =>
      matchRecords.map((match) => ({
        ...match,
        createdAt: new Date(match.createdAt),
        actionsRun: parseAdminRuleActionRuns(match.actionsRun),
      })),
    [matchRecords],
  );

  const results = {
    data: matches,
    perPage: matchesPage?.perPage ?? 20,
    currentPage: matchesPage?.currentPage ?? 1,
    totalPages: matchesPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'When',
        cell: ({ row }) => (
          <span title={formatDate(row.original.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}>
            {DateTime.fromJSDate(row.original.createdAt).setLocale('en-US').toRelative()}
          </span>
        ),
      },
      ...(showRule
        ? ([
            {
              header: 'Rule',
              cell: ({ row }) => (
                <Link
                  href={`/admin/rules/${row.original.ruleId}`}
                  className="block max-w-[14rem] truncate font-medium hover:underline"
                  title={row.original.ruleName}
                >
                  {row.original.ruleName}
                </Link>
              ),
            },
            {
              header: 'Trigger',
              cell: ({ row }) => <AdminRuleTriggerBadge trigger={row.original.trigger} />,
            },
          ] satisfies Array<DataTableColumnDef<AdminRuleMatchRow>>)
        : []),
      {
        header: 'User',
        cell: ({ row }) =>
          row.original.actorUserId !== null ? (
            <Link
              href={`/admin/users/${row.original.actorUserId}`}
              className="block max-w-[14rem] truncate hover:underline"
              title={row.original.actorUserEmail ?? undefined}
            >
              {row.original.actorUserEmail}
            </Link>
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
      {
        header: 'Mode',
        cell: ({ row }) => <AdminRuleModeBadge mode={row.original.mode} />,
      },
      {
        header: 'Actions',
        cell: ({ row }) =>
          row.original.actionsRun.length === 0 ? (
            <span className="text-muted-foreground">None</span>
          ) : (
            <div className="flex max-w-[20rem] flex-wrap gap-1 whitespace-normal">
              {row.original.actionsRun.map((actionRun, index) => (
                <Badge
                  key={index}
                  variant={ACTION_RUN_STATUS_BADGE_VARIANT[actionRun.status]}
                  size="small"
                  title={actionRun.error}
                >
                  {ADMIN_RULE_ACTION_MAP[actionRun.type]}
                  {actionRun.status !== 'ran' && (
                    <span className="ml-1 opacity-70">({ADMIN_RULE_ACTION_RUN_STATUS_MAP[actionRun.status]})</span>
                  )}
                </Badge>
              ))}
            </div>
          ),
      },
    ] satisfies Array<DataTableColumnDef<AdminRuleMatchRow>>;
  }, [showRule]);

  return (
    <div className="relative">
      <DataTable
        columns={columns}
        data={results.data}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
        hasFilters={hasFilters}
        onClearFilters={onClearFilters}
      >
        {(table) =>
          results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />
        }
      </DataTable>

      {isLoadingNextPage && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/50">
          <LoaderIcon className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  );
};

type AdminRuleMatchRow = {
  id: string;
  createdAt: Date;
  mode: TAdminRuleMode;
  trigger: TAdminRuleTrigger;
  actionsRun: TAdminRuleActionRuns;
  ruleId: string;
  ruleName: string;
  actorUserId: number | null;
  actorUserEmail: string | null;
};

const ACTION_RUN_STATUS_BADGE_VARIANT = {
  ran: 'default',
  would_run: 'secondary',
  failed: 'destructive',
  skipped: 'neutral',
} as const satisfies Record<TAdminRuleActionRunStatus, string>;
