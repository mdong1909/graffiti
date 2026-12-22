import { TeamType } from "@graffiti/shared/records/enums.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/primitives/badge";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { TableCell } from "@graffiti/ui/primitives/table";
import { Group, Skeleton } from "@mantine/core";
import { DotsThreeIcon, GearIcon, UserIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense, useMemo } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import {
  AdminTeamRowListView,
  AdminTeamRowView,
  AdminTeamsPageView,
  adminTeamsRequest,
  parsePagingSearchParams,
} from "~/client/admin/teams-views";

import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

import classes from "./tables.module.css";

export const AdminTeamsTable = () => (
  <Suspense fallback={<TeamsDataTable isLoading />}>
    <LoadedAdminTeamsTable />
  </Suspense>
);

const LoadedAdminTeamsTable = () => {
  const [searchParams] = useSearchParams();

  const { adminTeams: pageRef } = usePageRequest(
    adminTeamsRequest(parsePagingSearchParams(searchParams)),
  );

  const teamsPage = useView(AdminTeamsPageView, pageRef);
  const [items = []] = useListView(AdminTeamRowListView, teamsPage?.teams);
  const teams = useViews(
    AdminTeamRowView,
    items.map(({ node }) => node),
  );

  return (
    <TeamsDataTable
      results={{
        data: [...teams],
        perPage: teamsPage?.perPage ?? 10,
        currentPage: teamsPage?.currentPage ?? 1,
        totalPages: teamsPage?.totalPages ?? 1,
      }}
    />
  );
};

type TeamsDataTableProps = {
  results?: {
    data: Array<{
      id: number;
      name: string;
      type: TeamType;
      createdAt: string;
      ownerId: number;
      ownerName: string | null;
    }>;
    perPage: number;
    currentPage: number;
    totalPages: number;
  };
  isLoading?: boolean;
};

const TeamsDataTable = ({
  results = {
    data: [],
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  },
  isLoading = false,
}: TeamsDataTableProps) => {
  const updateSearchParams = useUpdateSearchParams();

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const columns = useMemo(() => {
    return [
      {
        header: "Team",
        accessorKey: "name",
        cell: ({ row }) => (
          <Link href={`/admin/teams/${row.original.id}`}>{row.original.name}</Link>
        ),
      },
      {
        header: "Type",
        accessorKey: "type",
        cell: ({ row }) => (
          <Badge variant="neutral">
            {row.original.type === TeamType.PERSONAL ? "Personal" : "Team"}
          </Badge>
        ),
      },
      {
        header: "Created At",
        accessorKey: "createdAt",
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: "Owner",
        accessorKey: "ownerName",
        cell: ({ row }) => (
          <Link href={`/admin/users/${row.original.ownerId}`}>{row.original.ownerName}</Link>
        ),
      },
      {
        id: "actions",
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <DotsThreeIcon size={20} className={classes.dimmedIcon} />
            </DropdownMenuTrigger>

            <DropdownMenuContent className={classes.menu} align="start" forceMount>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>

              <DropdownMenuItem asChild>
                <Link href={`/admin/teams/${row.original.id}`}>
                  <GearIcon size={16} className={classes.itemIcon} />
                  Manage
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link href={`/admin/users/${row.original.ownerId}`}>
                  <UserIcon size={16} className={classes.itemIcon} />
                  View owner
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)["data"][number]>>;
  }, []);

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
          rows: 3,
          component: (
            <>
              <TableCell className={classes.skeletonCell}>
                <Skeleton h={16} w={80} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={48} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={48} radius="xl" />
              </TableCell>
              <TableCell>
                <Skeleton h={16} w={48} radius="xl" />
              </TableCell>
              <TableCell>
                <Group justify="flex-end" gap="xs" wrap="nowrap">
                  <Skeleton h={8} w={24} radius="sm" />
                </Group>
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
