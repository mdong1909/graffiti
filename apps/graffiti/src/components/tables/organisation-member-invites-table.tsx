import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { isOrganisationRoleWithinUserHierarchy } from '@graffiti/lib/utils/organisations';
import { trpc } from '@graffiti/trpc/react';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { History, MoreHorizontal, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

export const OrganisationMemberInvitesTable = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const organisation = useCurrentOrganisation();

  const { toast } = useToast();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const { data, isLoading, isLoadingError } = trpc.organisation.member.invite.find.useQuery(
    {
      organisationId: organisation.id,
      query: parsedSearchParams.query,
      page: parsedSearchParams.page,
      perPage: parsedSearchParams.perPage,
      status: OrganisationMemberInviteStatus.PENDING,
    },
    {
      placeholderData: (previousData) => previousData,
    },
  );

  const { mutateAsync: resendOrganisationMemberInvitation } = trpc.organisation.member.invite.resend.useMutation({
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Invitation has been resent',
      });
    },
    onError: () => {
      toast({
        title: 'Something went wrong',
        description: 'Unable to resend invitation. Please try again.',
        variant: 'destructive',
      });
    },
  });

  const { mutateAsync: deleteOrganisationMemberInvitations } = trpc.organisation.member.invite.deleteMany.useMutation({
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Invitation has been deleted',
      });
    },
    onError: () => {
      toast({
        title: 'Something went wrong',
        description: 'Unable to delete invitation. Please try again.',
        variant: 'destructive',
      });
    },
  });

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = data ?? {
    data: [],
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Organisation Member',
        cell: ({ row }) => {
          return (
            <AvatarWithText
              avatarClass="h-12 w-12"
              avatarFallback={row.original.email.slice(0, 1).toUpperCase()}
              primaryText={<span className="font-semibold text-foreground/80">{row.original.email}</span>}
            />
          );
        },
      },
      {
        header: 'Role',
        accessorKey: 'role',
        cell: ({ row }) => ORGANISATION_MEMBER_ROLE_MAP[row.original.organisationRole],
      },
      {
        header: 'Invited At',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <MoreHorizontal className="h-5 w-5 text-muted-foreground" />
            </DropdownMenuTrigger>

            <DropdownMenuContent className="w-52" align="start" forceMount>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>

              <DropdownMenuItem
                onClick={async () =>
                  resendOrganisationMemberInvitation({
                    organisationId: organisation.id,
                    invitationId: row.original.id,
                  })
                }
              >
                <History className="mr-2 h-4 w-4" />
                Resend
              </DropdownMenuItem>

              {isOrganisationRoleWithinUserHierarchy(
                organisation.currentOrganisationRole,
                row.original.organisationRole,
              ) && (
                <DropdownMenuItem
                  onClick={async () =>
                    deleteOrganisationMemberInvitations({
                      organisationId: organisation.id,
                      invitationIds: [row.original.id],
                    })
                  }
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remove
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, []);

  return (
    <DataTable
      columns={columns}
      data={results.data}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
      error={{
        enable: isLoadingError,
      }}
      skeleton={{
        enable: isLoading,
        rows: 3,
        component: (
          <>
            <TableCell className="w-1/2 py-4 pr-4">
              <div className="flex w-full flex-row items-center">
                <Skeleton className="h-12 w-12 flex-shrink-0 rounded-full" />
                <Skeleton className="ml-2 h-4 w-1/3 max-w-[10rem]" />
              </div>
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-12 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-20 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-6 rounded-full" />
            </TableCell>
          </>
        ),
      }}
    >
      {(table) => results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />}
    </DataTable>
  );
};
