import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { Input } from "@graffiti/ui/primitives/input";
import { Box } from "@mantine/core";
import {
  CaretDownIcon,
  CaretUpDownIcon,
  CaretUpIcon,
  CircleNotchIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useEffect, useMemo, useState, useTransition } from "react";

import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

import classes from "./tables.module.css";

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
  const [searchString, setSearchString] = useState("");
  const debouncedSearchString = useDebouncedValue(searchString, 1000);

  const columns = useMemo(() => {
    return [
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
                {row.getValue("name")}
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
        cell: ({ row }) => <div>{Number(row.getValue("signingVolume"))}</div>,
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
  }, [sortOrder, sortBy, dateRange]);

  useEffect(() => {
    startTransition(() => {
      updateSearchParams({
        search: debouncedSearchString,
        page: 1,
        perPage,
        sortBy,
        sortOrder,
      });
    });
  }, [debouncedSearchString]);

  const onPaginationChange = (page: number, perPage: number) => {
    startTransition(() => {
      updateSearchParams({
        page,
        perPage,
      });
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchString(e.target.value);
  };

  const handleColumnSort = (column: "name" | "createdAt" | "signingVolume") => {
    startTransition(() => {
      updateSearchParams({
        search: debouncedSearchString,
        page,
        perPage,
        sortBy: column,
        sortOrder: sortBy === column && sortOrder === "asc" ? "desc" : "asc",
      });
    });
  };

  return (
    <Box pos="relative">
      <Box my="lg">
        <Input
          type="text"
          placeholder="Search by team name"
          value={searchString}
          onChange={handleChange}
        />
      </Box>
      <DataTable
        columns={columns}
        data={teams}
        perPage={perPage}
        currentPage={page}
        totalPages={totalPages}
        onPaginationChange={onPaginationChange}
      >
        {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
      </DataTable>

      {isPending && (
        <div className={classes.loadingOverlay}>
          <CircleNotchIcon size={32} className={classes.spinner} />
        </div>
      )}
    </Box>
  );
};
