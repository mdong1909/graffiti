import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Box } from "@mantine/core";
import {
  CaretDownIcon,
  CaretUpDownIcon,
  CaretUpIcon,
  CircleNotchIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useTransition } from "react";

import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";
import { DataTablePagination } from "~/client/ui/data-table-pagination";

import { ListSearch } from "../navigation/list-search";
import { useUpdateSearchParams } from "../url/use-update-search-params";

import classes from "../ui/tables.module.css";

export type TeamOverview = {
  id: number;
  name: string;
  signingVolume: number;
  createdAt: Date;
  isActive?: boolean;
  memberCount?: number;
};

type TeamOverviewTableProps = {
  teams: Array<TeamOverview>;
  totalPages: number;
  perPage: number;
  page: number;
  sortBy: "name" | "createdAt" | "signingVolume";
  sortOrder: "asc" | "desc";
  dateRange: DateRange;
};

export const AdminTeamOverviewTable = ({
  teams,
  totalPages,
  perPage,
  page,
  sortBy,
  sortOrder,
  dateRange,
}: TeamOverviewTableProps) => {
  const [isPending, startTransition] = useTransition();
  const updateSearchParams = useUpdateSearchParams();

  const columns = [
    {
      header: () => (
        <div className={classes.sortHeader} onClick={() => handleColumnSort("name")}>
          Name
          {sortBy === "name" ? (
            sortOrder === "asc" ? (
              <CaretUpIcon size={16} className={classes.sortIcon} />
            ) : (
              <CaretDownIcon size={16} className={classes.sortIcon} />
            )
          ) : (
            <CaretUpDownIcon size={16} className={classes.sortIcon} />
          )}
        </div>
      ),
      accessorKey: "name",
      cell: ({ row }) => {
        return (
          <div>
            <Link
              className={classes.link}
              href={`/admin/team-insights/${row.original.id}?dateRange=${dateRange}`}
            >
              {row.original.name}
            </Link>
          </div>
        );
      },
      size: 240,
    },
    {
      header: () => (
        <div className={classes.sortHeader} onClick={() => handleColumnSort("signingVolume")}>
          <span className={classes.nowrap}>Document Volume</span>
          {sortBy === "signingVolume" ? (
            sortOrder === "asc" ? (
              <CaretUpIcon size={16} className={classes.sortIcon} />
            ) : (
              <CaretDownIcon size={16} className={classes.sortIcon} />
            )
          ) : (
            <CaretUpDownIcon size={16} className={classes.sortIcon} />
          )}
        </div>
      ),
      accessorKey: "signingVolume",
      cell: ({ row }) => <div>{Number(row.original.signingVolume)}</div>,
      size: 160,
    },
    {
      header: () => {
        return <>Members</>;
      },
      accessorKey: "memberCount",
      cell: ({ row }) => <div>{Number(row.original.memberCount) || 0}</div>,
      size: 160,
    },
    {
      header: () => {
        return (
          <div className={classes.sortHeader} onClick={() => handleColumnSort("createdAt")}>
            <span className={classes.nowrap}>Created</span>
            {sortBy === "createdAt" ? (
              sortOrder === "asc" ? (
                <CaretUpIcon size={16} className={classes.sortIcon} />
              ) : (
                <CaretDownIcon size={16} className={classes.sortIcon} />
              )
            ) : (
              <CaretUpDownIcon size={16} className={classes.sortIcon} />
            )}
          </div>
        );
      },
      accessorKey: "createdAt",
      cell: ({ row }) => formatDate(new Date(row.original.createdAt)),
      size: 120,
    },
  ] satisfies Array<DataTableColumnDef<TeamOverview>>;

  const onPaginationChange = (page: number, perPage: number) => {
    startTransition(() => {
      updateSearchParams({
        page,
        perPage,
      });
    });
  };

  const handleColumnSort = (column: "name" | "createdAt" | "signingVolume") => {
    startTransition(() => {
      updateSearchParams({
        page,
        perPage,
        sortBy: column,
        sortOrder: sortBy === column && sortOrder === "asc" ? "desc" : "asc",
      });
    });
  };

  return (
    <Box pos="relative">
      <Box mb="md">
        <ListSearch />
      </Box>
      <DataTable
        columns={columns}
        data={teams}
        perPage={perPage}
        currentPage={page}
        totalPages={totalPages}
        onPaginationChange={onPaginationChange}
      >
        {(table) => <DataTablePagination table={table} />}
      </DataTable>

      {isPending && (
        <div className={classes.loadingOverlay}>
          <CircleNotchIcon size={32} className={classes.spinner} />
        </div>
      )}
    </Box>
  );
};
