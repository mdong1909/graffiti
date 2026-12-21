import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { Link } from '@void/react';
import { ChevronDownIcon, ChevronsUpDownIcon, ChevronUpIcon } from 'lucide-react';
import { Suspense, useMemo } from 'react';
import { useListView, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import {
  OrganisationStatListView,
  OrganisationStatsPageView,
  OrganisationStatView,
  organisationStatsRequest,
  parseOrganisationStatsSearchParams,
} from '~/client/admin/organisations-views';
import type { TOrganisationStatsOrderByColumn } from '~/client/admin/organisations-views';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

type OrderByColumn = TOrganisationStatsOrderByColumn;

/**
 * Number of days to divide the period's usage by to get a per-day average.
 *
 * For the in-progress (current) month we divide by today's UTC day-of-month so the
 * average reflects elapsed days only. For a fully-elapsed past month we divide by the
 * total number of days in that month.
 */
const getPeriodDivisor = (period: string): number => {
  if (period === currentMonthlyPeriod()) {
    return new Date().getUTCDate();
  }

  const [yearStr, monthStr] = period.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (Number.isNaN(year) || Number.isNaN(month)) {
    return new Date().getUTCDate();
  }

  // Day 0 of the following month resolves to the last day of `month`.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
};

export type OrganisationStatsDisplayMode = 'usage' | 'quotas' | 'averages';

type AdminOrganisationStatsTableProps = {
  displayMode?: OrganisationStatsDisplayMode;
};

export const AdminOrganisationStatsTable = ({ displayMode = 'usage' }: AdminOrganisationStatsTableProps) => (
  <Suspense fallback={<StatsDataTable displayMode={displayMode} isLoading />}>
    <LoadedAdminOrganisationStatsTable displayMode={displayMode} />
  </Suspense>
);

const LoadedAdminOrganisationStatsTable = ({ displayMode }: AdminOrganisationStatsTableProps) => {
  const [searchParams] = useSearchParams();

  const { adminOrganisationStats: pageRef } = usePageRequest(
    organisationStatsRequest(parseOrganisationStatsSearchParams(searchParams)),
  );

  const statsPage = useView(OrganisationStatsPageView, pageRef);
  const [items = []] = useListView(OrganisationStatListView, statsPage?.stats);
  const stats = useViews(
    OrganisationStatView,
    items.map(({ node }) => node),
  );

  return (
    <StatsDataTable
      displayMode={displayMode}
      results={{
        data: [...stats],
        perPage: statsPage?.perPage ?? 10,
        currentPage: statsPage?.currentPage ?? 1,
        totalPages: statsPage?.totalPages ?? 1,
      }}
    />
  );
};

type StatsDataTableProps = AdminOrganisationStatsTableProps & {
  results?: {
    data: Array<{
      id: string;
      organisationId: string;
      organisationName: string;
      originalClaimId: string | null;
      period: string;
      documentCount: number;
      emailCount: number;
      apiCount: number;
      emailReports: number;
      teamCount: number;
      documentQuota: number | null;
      emailQuota: number | null;
      apiQuota: number | null;
      totalCount: number;
    }>;
    perPage: number;
    currentPage: number;
    totalPages: number;
  };
  isLoading?: boolean;
};

const StatsDataTable = ({
  displayMode = 'usage',
  results = {
    data: [],
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  },
  isLoading = false,
}: StatsDataTableProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const { period, orderByColumn, orderByDirection } = parseOrganisationStatsSearchParams(searchParams);

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const handleColumnSort = (column: OrderByColumn) => {
    const nextDirection = orderByColumn === column && orderByDirection === 'desc' ? 'asc' : 'desc';

    // Use the functional updater so we merge onto the latest params. Reading the
    // captured `searchParams` here would drop filters (e.g. claimId) that changed
    // after this handler was memoised into the column definitions.
    void setSearchParams((previous) => {
      const next = new URLSearchParams(previous);

      next.set('orderByColumn', column);
      next.set('orderByDirection', nextDirection);
      next.set('page', '1');

      return next;
    });
  };

  const columns = useMemo(() => {
    const divisor = getPeriodDivisor(period);

    const formatPerDay = (used: number) => {
      const perDay = divisor > 0 ? used / divisor : 0;
      const rounded = Math.round(perDay * 10) / 10;

      return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    };

    const renderUsageCell = (used: number, quota: number | null) => {
      if (displayMode === 'averages') {
        return formatPerDay(used);
      }

      if (displayMode === 'quotas') {
        return (
          <span>
            {used}/{quota === null ? '∞' : quota}
          </span>
        );
      }

      return <span>{used}</span>;
    };

    const sortableHeader = (label: string, column: OrderByColumn) => (
      <button
        type="button"
        className="flex cursor-pointer items-center whitespace-nowrap"
        onClick={() => handleColumnSort(column)}
      >
        {label}
        {orderByColumn === column ? (
          orderByDirection === 'asc' ? (
            <ChevronUpIcon className="ml-2 h-4 w-4" />
          ) : (
            <ChevronDownIcon className="ml-2 h-4 w-4" />
          )
        ) : (
          <ChevronsUpDownIcon className="ml-2 h-4 w-4" />
        )}
      </button>
    );

    return [
      {
        header: 'Organisation',
        accessorKey: 'organisationName',
        cell: ({ row }) => (
          <Link href={`/admin/organisations/${row.original.organisationId}`} className="text-sm hover:underline">
            {row.original.organisationName}
          </Link>
        ),
      },
      {
        header: 'Claim',
        accessorKey: 'originalClaimId',
        cell: ({ row }) => <span className="text-muted-foreground text-sm">{row.original.originalClaimId ?? '—'}</span>,
      },
      {
        header: () => sortableHeader('Teams', 'teamCount'),
        accessorKey: 'teamCount',
        cell: ({ row }) => row.original.teamCount,
      },
      {
        header: 'Period',
        accessorKey: 'period',
        cell: ({ row }) => <span className="text-sm">{row.original.period}</span>,
      },
      {
        header: () => sortableHeader('Documents', 'documentCount'),
        accessorKey: 'documentCount',
        cell: ({ row }) => renderUsageCell(row.original.documentCount, row.original.documentQuota),
      },
      {
        header: () => sortableHeader('Emails', 'emailCount'),
        accessorKey: 'emailCount',
        cell: ({ row }) => renderUsageCell(row.original.emailCount, row.original.emailQuota),
      },
      {
        header: () => sortableHeader('API', 'apiCount'),
        accessorKey: 'apiCount',
        cell: ({ row }) => renderUsageCell(row.original.apiCount, row.original.apiQuota),
      },
      {
        header: () => sortableHeader('Reports', 'emailReports'),
        accessorKey: 'emailReports',
        cell: ({ row }) => row.original.emailReports,
      },
      {
        header: () => sortableHeader('Total', 'totalCount'),
        accessorKey: 'totalCount',
        cell: ({ row }) => <span className="font-medium">{row.original.totalCount}</span>,
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
    // `searchParams` must be a dependency: `handleColumnSort` closes over `setSearchParams`,
    // whose functional updater is bound to the `searchParams` captured at creation time.
    // Without this, changing a filter (e.g. claimId) wouldn't refresh the memoised handler,
    // and sorting would merge onto stale params and drop the active filter.
  }, [orderByColumn, orderByDirection, period, displayMode, searchParams]);

  return (
    <div>
      <DataTable
        columns={columns}
        data={results.data}
        rowClassName="text-sm"
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
        skeleton={{
          enable: isLoading,
          rows: 5,
          component: (
            <>
              <TableCell className="py-4 pr-4">
                <Skeleton className="h-4 w-32 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-24 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-10 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-16 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-10 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-10 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-10 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-10 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-10 rounded-full" />
              </TableCell>
            </>
          ),
        }}
      >
        {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
      </DataTable>
    </div>
  );
};
