import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { ActionIcon, Group, Menu, Skeleton, Table } from "@mantine/core";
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
import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";
import { DataTablePagination } from "~/client/ui/data-table-pagination";

import { useSearchParams } from "../url/use-search-params";
import { useUpdateSearchParams } from "../url/use-update-search-params";

import classes from "../ui/tables.module.css";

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
          <Menu position="bottom-start" width={208}>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`More for ${row.original.name}`}
              >
                <DotsThreeIcon size={18} weight="bold" />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Actions</Menu.Label>
              <Menu.Item
                component={Link}
                href={`/admin/teams/${row.original.id}`}
                leftSection={<GearIcon size={14} />}
              >
                Manage
              </Menu.Item>
              <Menu.Item
                component={Link}
                href={`/admin/users/${row.original.ownerId}`}
                leftSection={<UserIcon size={14} />}
              >
                View owner
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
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
              <Table.Td className={classes.skeletonCell}>
                <Skeleton h={16} w={80} radius="xl" />
              </Table.Td>
              <Table.Td>
                <Skeleton h={16} w={48} radius="xl" />
              </Table.Td>
              <Table.Td>
                <Skeleton h={16} w={48} radius="xl" />
              </Table.Td>
              <Table.Td>
                <Skeleton h={16} w={48} radius="xl" />
              </Table.Td>
              <Table.Td>
                <Group justify="flex-end" gap="xs" wrap="nowrap">
                  <Skeleton h={8} w={24} radius="sm" />
                </Group>
              </Table.Td>
            </>
          ),
        }}
      >
        {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
      </DataTable>
    </div>
  );
};
