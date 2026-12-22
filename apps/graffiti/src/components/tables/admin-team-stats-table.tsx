import { currentMonthlyPeriod } from "@graffiti/lib/universal/monthly-period";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { TableCell } from "@graffiti/ui/primitives/table";
import { Skeleton, Text } from "@mantine/core";
import { CaretDownIcon, CaretUpDownIcon, CaretUpIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense, useMemo } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import {
  TeamStatListView,
  TeamStatsPageView,
  TeamStatView,
  teamStatsRequest,
  parseTeamStatsSearchParams,
} from "~/client/admin/teams-views";
import type { TTeamStatsOrderByColumn } from "~/client/admin/teams-views";

import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

import classes from "./tables.module.css";

type OrderByColumn = TTeamStatsOrderByColumn;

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

  const [yearStr, monthStr] = period.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (Number.isNaN(year) || Number.isNaN(month)) {
    return new Date().getUTCDate();
  }

  // Day 0 of the following month resolves to the last day of `month`.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
};

export type TeamStatsDisplayMode = "usage" | "quotas" | "averages";

type AdminTeamStatsTableProps = {
  displayMode?: TeamStatsDisplayMode;
};

export const AdminTeamStatsTable = ({ displayMode = "usage" }: AdminTeamStatsTableProps) => (
  <Suspense fallback={<StatsDataTable displayMode={displayMode} isLoading />}>
    <LoadedAdminTeamStatsTable displayMode={displayMode} />
  </Suspense>
);

const LoadedAdminTeamStatsTable = ({ displayMode }: AdminTeamStatsTableProps) => {
  const [searchParams] = useSearchParams();

  const { adminTeamStats: pageRef } = usePageRequest(
    teamStatsRequest(parseTeamStatsSearchParams(searchParams)),
  );

  const statsPage = useView(TeamStatsPageView, pageRef);
  const [items = []] = useListView(TeamStatListView, statsPage?.stats);
  const stats = useViews(
    TeamStatView,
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

type StatsDataTableProps = AdminTeamStatsTableProps & {
  results?: {
    data: Array<{
      id: string;
      teamId: number;
      teamName: string;
      originalClaimId: string | null;
      period: string;
      documentCount: number;
      emailCount: number;
      apiCount: number;
      emailReports: number;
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
  displayMode = "usage",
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

  const { period, orderByColumn, orderByDirection } = parseTeamStatsSearchParams(searchParams);

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const handleColumnSort = (column: OrderByColumn) => {
    const nextDirection = orderByColumn === column && orderByDirection === "desc" ? "asc" : "desc";

    // Use the functional updater so we merge onto the latest params. Reading the
    // captured `searchParams` here would drop filters (e.g. claimId) that changed
    // after this handler was memoised into the column definitions.
    void setSearchParams((previous) => {
      const next = new URLSearchParams(previous);

      next.set("orderByColumn", column);
      next.set("orderByDirection", nextDirection);
      next.set("page", "1");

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
      if (displayMode === "averages") {
        return formatPerDay(used);
      }

      if (displayMode === "quotas") {
        return (
          <span>
            {used}/{quota === null ? "∞" : quota}
          </span>
        );
      }

      return <span>{used}</span>;
    };

    const sortableHeader = (label: string, column: OrderByColumn) => (
      <button type="button" className={classes.sortHeader} onClick={() => handleColumnSort(column)}>
        {label}
        {orderByColumn === column ? (
          orderByDirection === "asc" ? (
            <CaretUpIcon size={16} className={classes.sortIcon} />
          ) : (
            <CaretDownIcon size={16} className={classes.sortIcon} />
          )
        ) : (
          <CaretUpDownIcon size={16} className={classes.sortIcon} />
        )}
      </button>
    );

    return [
      {
        header: "Team",
        accessorKey: "teamName",
        cell: ({ row }) => (
          <Link href={`/admin/teams/${row.original.teamId}`} className={classes.link}>
            {row.original.teamName}
          </Link>
        ),
      },
      {
        header: "Claim",
        accessorKey: "originalClaimId",
        cell: ({ row }) => (
          <Text span c="dimmed" size="sm">
            {row.original.originalClaimId ?? "—"}
          </Text>
        ),
      },
      {
        header: "Period",
        accessorKey: "period",
        cell: ({ row }) => (
          <Text span size="sm">
            {row.original.period}
          </Text>
        ),
      },
      {
        header: () => sortableHeader("Documents", "documentCount"),
        accessorKey: "documentCount",
        cell: ({ row }) => renderUsageCell(row.original.documentCount, row.original.documentQuota),
      },
      {
        header: () => sortableHeader("Emails", "emailCount"),
        accessorKey: "emailCount",
        cell: ({ row }) => renderUsageCell(row.original.emailCount, row.original.emailQuota),
      },
      {
        header: () => sortableHeader("API", "apiCount"),
        accessorKey: "apiCount",
        cell: ({ row }) => renderUsageCell(row.original.apiCount, row.original.apiQuota),
      },
      {
        header: () => sortableHeader("Reports", "emailReports"),
        accessorKey: "emailReports",
        cell: ({ row }) => row.original.emailReports,
      },
      {
        header: () => sortableHeader("Total", "totalCount"),
        accessorKey: "totalCount",
        cell: ({ row }) => (
          <Text span fw={500} inherit>
            {row.original.totalCount}
          </Text>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)["data"][number]>>;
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
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
        skeleton={{
          enable: isLoading,
          rows: 5,
          component: (
            <>
              <TableCell className={classes.skeletonCell}>
                <Skeleton h={16} w={128} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={96} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={40} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={64} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={40} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={40} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={40} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={40} radius="xl" />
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
