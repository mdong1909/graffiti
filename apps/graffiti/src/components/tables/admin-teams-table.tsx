import { TeamType } from '@graffiti/db/enums';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { Badge } from '@graffiti/ui/primitives/badge';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@graffiti/ui/primitives/dropdown-menu';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { Link } from '@void/react';
import { MoreHorizontalIcon, SettingsIcon, UserIcon } from 'lucide-react';
import { Suspense, useMemo } from 'react';
import { useListView, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import {
  AdminTeamRowListView,
  AdminTeamRowView,
  AdminTeamsPageView,
  adminTeamsRequest,
  parsePagingSearchParams,
} from '~/client/admin/teams-views';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

export const AdminTeamsTable = () => (
  <Suspense fallback={<TeamsDataTable isLoading />}>
    <LoadedAdminTeamsTable />
  </Suspense>
);

const LoadedAdminTeamsTable = () => {
  const [searchParams] = useSearchParams();

  const { adminTeams: pageRef } = usePageRequest(adminTeamsRequest(parsePagingSearchParams(searchParams)));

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
        header: 'Team',
        accessorKey: 'name',
        cell: ({ row }) => <Link href={`/admin/teams/${row.original.id}`}>{row.original.name}</Link>,
      },
      {
        header: 'Type',
        accessorKey: 'type',
        cell: ({ row }) => (
          <Badge variant="neutral">{row.original.type === TeamType.PERSONAL ? 'Personal' : 'Team'}</Badge>
        ),
      },
      {
        header: 'Created At',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Owner',
        accessorKey: 'ownerName',
        cell: ({ row }) => <Link href={`/admin/users/${row.original.ownerId}`}>{row.original.ownerName}</Link>,
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <MoreHorizontalIcon className="h-5 w-5 text-muted-foreground" />
            </DropdownMenuTrigger>

            <DropdownMenuContent className="w-52" align="start" forceMount>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>

              <DropdownMenuItem asChild>
                <Link href={`/admin/teams/${row.original.id}`}>
                  <SettingsIcon className="mr-2 h-4 w-4" />
                  Manage
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link href={`/admin/users/${row.original.ownerId}`}>
                  <UserIcon className="mr-2 h-4 w-4" />
                  View owner
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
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
              <TableCell className="py-4 pr-4">
                <Skeleton className="h-4 w-20 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-12 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-12 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-12 rounded-full" />
              </TableCell>
              <TableCell>
                <div className="flex flex-row justify-end space-x-2">
                  <Skeleton className="h-2 w-6 rounded" />
                </div>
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
