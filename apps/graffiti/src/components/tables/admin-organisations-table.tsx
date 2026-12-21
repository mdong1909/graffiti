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
  AdminOrganisationRowListView,
  AdminOrganisationRowView,
  AdminOrganisationsPageView,
  adminOrganisationsRequest,
  parsePagingSearchParams,
} from '~/client/admin/organisations-views';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

type AdminOrganisationsTableOptions = {
  ownerUserId?: number;
  memberUserId?: number;
  showOwnerColumn?: boolean;
  hidePaginationUntilOverflow?: boolean;
};

export const AdminOrganisationsTable = (props: AdminOrganisationsTableOptions) => (
  <Suspense fallback={<OrganisationsDataTable {...props} isLoading />}>
    <LoadedAdminOrganisationsTable {...props} />
  </Suspense>
);

const LoadedAdminOrganisationsTable = (props: AdminOrganisationsTableOptions) => {
  const [searchParams] = useSearchParams();

  const { adminOrganisations: pageRef } = usePageRequest(
    adminOrganisationsRequest({
      ...parsePagingSearchParams(searchParams),
      ownerUserId: props.ownerUserId,
      memberUserId: props.memberUserId,
    }),
  );

  const organisationsPage = useView(AdminOrganisationsPageView, pageRef);
  const [items = []] = useListView(AdminOrganisationRowListView, organisationsPage?.organisations);
  const organisations = useViews(
    AdminOrganisationRowView,
    items.map(({ node }) => node),
  );

  return (
    <OrganisationsDataTable
      {...props}
      results={{
        data: [...organisations],
        perPage: organisationsPage?.perPage ?? 10,
        currentPage: organisationsPage?.currentPage ?? 1,
        totalPages: organisationsPage?.totalPages ?? 1,
      }}
    />
  );
};

type OrganisationsDataTableProps = AdminOrganisationsTableOptions & {
  results?: {
    data: Array<{
      id: string;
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

const OrganisationsDataTable = ({
  memberUserId,
  showOwnerColumn = true,
  hidePaginationUntilOverflow,
  results = {
    data: [],
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  },
  isLoading = false,
}: OrganisationsDataTableProps) => {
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
        header: 'Organisation',
        accessorKey: 'name',
        cell: ({ row }) => <Link href={`/admin/organisations/${row.original.id}`}>{row.original.name}</Link>,
      },
      {
        header: 'Created At',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: 'owner',
        header: 'Owner',
        accessorKey: 'ownerName',
        cell: ({ row }) => <Link href={`/admin/users/${row.original.ownerId}`}>{row.original.ownerName}</Link>,
      },
      {
        id: 'role',
        header: 'Role',
        cell: ({ row }) => (
          <Badge variant="neutral">{row.original.ownerId === memberUserId ? 'Owner' : 'Member'}</Badge>
        ),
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
                <Link href={`/admin/organisations/${row.original.id}`}>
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
  }, [memberUserId, showOwnerColumn]);

  return (
    <div>
      <DataTable
        columns={columns}
        data={results.data}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
        columnVisibility={{
          owner: showOwnerColumn,
          role: memberUserId !== undefined,
        }}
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
        {(table) =>
          !hidePaginationUntilOverflow || table.getPageCount() > 1 ? (
            <DataTablePagination additionalInformation="VisibleCount" table={table} />
          ) : null
        }
      </DataTable>
    </div>
  );
};
