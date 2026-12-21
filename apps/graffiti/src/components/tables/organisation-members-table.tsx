import { OrganisationGroupType } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { EXTENDED_ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { isOrganisationRoleWithinUserHierarchy } from '@graffiti/lib/utils/organisations';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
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
import { Edit, MoreHorizontal, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import { RefreshProvider } from '~/client/fate/refresh-context';
import { OrganisationMembersPageView, organisationMembersRequest } from '~/client/organisation/views';
import { parseOrganisationTableSearchParams } from '~/shared/organisation-table-search-params';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { OrganisationMemberDeleteDialog } from '~/components/dialogs/organisation-member-delete-dialog';
import { OrganisationMemberUpdateDialog } from '~/components/dialogs/organisation-member-update-dialog';

export const OrganisationMembersDataTable = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const organisation = useCurrentOrganisation();

  const request = organisationMembersRequest({
    organisationId: organisation.id,
    ...parseOrganisationTableSearchParams(searchParams),
  });

  const { organisationMembers: membersPageRef } = usePageRequest(request);
  const refetch = useRefetch(request);
  const membersPage = useView(OrganisationMembersPageView, membersPageRef);

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: (membersPage?.members.items ?? []).map(({ node }) => ({
      ...node,
      groups: node.groups.items.map((group) => group.node),
    })),
    perPage: membersPage?.perPage ?? 10,
    currentPage: membersPage?.currentPage ?? 1,
    totalPages: membersPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Organisation Member',
        cell: ({ row }) => {
          const avatarFallbackText = row.original.name
            ? extractInitials(row.original.name)
            : row.original.email.slice(0, 1).toUpperCase();

          return (
            <AvatarWithText
              avatarClass="h-12 w-12"
              avatarFallback={avatarFallbackText}
              primaryText={<span className="font-semibold text-foreground/80">{row.original.name}</span>}
              secondaryText={row.original.email}
            />
          );
        },
      },
      {
        header: 'Role',
        accessorKey: 'role',
        cell: ({ row }) =>
          organisation.ownerUserId === row.original.userId
            ? 'Owner'
            : EXTENDED_ORGANISATION_MEMBER_ROLE_MAP[row.original.currentOrganisationRole],
      },
      {
        header: 'Member Since',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Groups',
        cell: ({ row }) => row.original.groups.filter((group) => group.type === OrganisationGroupType.CUSTOM).length,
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

              <OrganisationMemberUpdateDialog
                currentUserOrganisationRole={organisation.currentOrganisationRole}
                organisationId={organisation.id}
                organisationMemberId={row.original.id}
                organisationMemberName={row.original.name ?? ''}
                organisationMemberRole={row.original.currentOrganisationRole}
                trigger={
                  <DropdownMenuItem
                    disabled={
                      organisation.ownerUserId === row.original.userId ||
                      !isOrganisationRoleWithinUserHierarchy(
                        organisation.currentOrganisationRole,
                        row.original.currentOrganisationRole,
                      )
                    }
                    onSelect={(e) => e.preventDefault()}
                    title="Update organisation member role"
                  >
                    <Edit className="mr-2 h-4 w-4" />
                    Update role
                  </DropdownMenuItem>
                }
              />

              <OrganisationMemberDeleteDialog
                organisationMemberId={row.original.id}
                organisationMemberName={row.original.name ?? ''}
                organisationMemberEmail={row.original.email}
                trigger={
                  <DropdownMenuItem
                    onSelect={(e) => e.preventDefault()}
                    disabled={
                      organisation.ownerUserId === row.original.userId ||
                      !isOrganisationRoleWithinUserHierarchy(
                        organisation.currentOrganisationRole,
                        row.original.currentOrganisationRole,
                      )
                    }
                    title="Remove organisation member"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Remove
                  </DropdownMenuItem>
                }
              />
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, []);

  return (
    <RefreshProvider refresh={refetch}>
      <DataTable
        columns={columns}
        data={results.data}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
      >
        {(table) =>
          results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />
        }
      </DataTable>
    </RefreshProvider>
  );
};
