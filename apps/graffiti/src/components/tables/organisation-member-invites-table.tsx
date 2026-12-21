import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { isOrganisationRoleWithinUserHierarchy } from '@graffiti/lib/utils/organisations';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { History, MoreHorizontal, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useFateClient, useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import {
  OrganisationIdView,
  OrganisationMemberInvitesPageView,
  organisationMemberInvitesRequest,
} from '~/client/organisation/views';
import { parseOrganisationTableSearchParams } from '~/shared/organisation-table-search-params';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

export const OrganisationMemberInvitesTable = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const organisation = useCurrentOrganisation();

  const { toast } = useToast();

  const fate = useFateClient();

  const request = organisationMemberInvitesRequest({
    organisationId: organisation.id,
    ...parseOrganisationTableSearchParams(searchParams),
    status: OrganisationMemberInviteStatus.PENDING,
  });

  const { organisationMemberInvites: invitesPageRef } = usePageRequest(request);
  const refetch = useRefetch(request);
  const invitesPage = useView(OrganisationMemberInvitesPageView, invitesPageRef);

  const resendOrganisationMemberInvitation = async (input: { organisationId: string; invitationId: string }) => {
    try {
      await unwrapMutation(
        fate.mutations.organisationInvite.resend({
          input,
          view: OrganisationIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Invitation has been resent',
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Unable to resend invitation. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const deleteOrganisationMemberInvitations = async (input: {
    organisationId: string;
    invitationIds: Array<string>;
  }) => {
    try {
      await unwrapMutation(
        fate.mutations.organisationInvite.deleteMany({
          input,
          view: OrganisationIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Invitation has been deleted',
      });

      await refetch();
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Unable to delete invitation. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: (invitesPage?.invites.items ?? []).map(({ node }) => node),
    perPage: invitesPage?.perPage ?? 10,
    currentPage: invitesPage?.currentPage ?? 1,
    totalPages: invitesPage?.totalPages ?? 1,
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
    >
      {(table) => results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />}
    </DataTable>
  );
};
