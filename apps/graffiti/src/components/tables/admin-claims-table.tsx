import { SUBSCRIPTION_CLAIM_FEATURE_FLAGS } from '@graffiti/lib/types/subscription';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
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
import { Link } from '@void/react';
import { EditIcon, MoreHorizontalIcon, Trash2Icon } from 'lucide-react';
import { Suspense, useMemo } from 'react';
import { useListView, useRefetch, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import {
  SubscriptionClaimListView,
  SubscriptionClaimsPageView,
  SubscriptionClaimView,
  parseSubscriptionClaimJson,
} from '~/client/admin/organisations-views';
import { useSubscriptionClaimsRequest } from '~/client/admin/use-subscription-claims-request';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import { ClaimDeleteDialog } from '../dialogs/claim-delete-dialog';
import { ClaimUpdateDialog } from '../dialogs/claim-update-dialog';

export const AdminClaimsTable = () => (
  <Suspense fallback={<ClaimsDataTable isLoading />}>
    <LoadedAdminClaimsTable />
  </Suspense>
);

const LoadedAdminClaimsTable = () => {
  const request = useSubscriptionClaimsRequest();

  const { subscriptionClaims: pageRef } = usePageRequest(request);
  const refetch = useRefetch(request);

  const claimsPage = useView(SubscriptionClaimsPageView, pageRef);
  const [items = []] = useListView(SubscriptionClaimListView, claimsPage?.claims);
  const claims = useViews(
    SubscriptionClaimView,
    items.map(({ node }) => node),
  );

  return (
    <ClaimsDataTable
      onClaimsChange={async () => {
        await refetch();
      }}
      results={{
        data: claims.map(parseSubscriptionClaimJson),
        perPage: claimsPage?.perPage ?? 10,
        currentPage: claimsPage?.currentPage ?? 1,
        totalPages: claimsPage?.totalPages ?? 1,
      }}
    />
  );
};

type TClaimRow = ReturnType<typeof parseSubscriptionClaimJson<SubscriptionClaimRow>>;

type SubscriptionClaimRow = {
  id: string;
  name: string;
  locked: boolean;
  teamCount: number;
  memberCount: number;
  envelopeItemCount: number;
  recipientCount: number;
  envelopeContentCount: number;
  envelopeContentImageCount: number;
  flags: string;
  documentRateLimits: string;
  documentQuota: number | null;
  emailRateLimits: string;
  emailQuota: number | null;
  apiRateLimits: string;
  apiQuota: number | null;
};

type ClaimsDataTableProps = {
  results?: {
    data: Array<TClaimRow>;
    perPage: number;
    currentPage: number;
    totalPages: number;
  };
  isLoading?: boolean;
  onClaimsChange?: () => Promise<void>;
};

const ClaimsDataTable = ({
  results = {
    data: [],
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  },
  isLoading = false,
  onClaimsChange,
}: ClaimsDataTableProps) => {
  const { toast } = useToast();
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
        header: 'ID',
        accessorKey: 'id',
        maxSize: 50,
        cell: ({ row }) => (
          <CopyTextButton value={row.original.id} onCopySuccess={() => toast({ title: 'ID copied to clipboard' })} />
        ),
      },
      {
        header: 'Name',
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link href={`/admin/organisations?query=claim:${row.original.id}`}>{row.original.name}</Link>
        ),
      },
      {
        header: 'Allowed teams',
        accessorKey: 'teamCount',
        cell: ({ row }) => {
          if (row.original.teamCount === 0) {
            return <p className="text-muted-foreground">Unlimited</p>;
          }

          return <p className="text-muted-foreground">{row.original.teamCount}</p>;
        },
      },
      {
        header: 'Feature Flags',
        cell: ({ row }) => {
          const flags = Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).filter(({ key }) => row.original.flags[key]);

          if (flags.length === 0) {
            return <p className="text-muted-foreground text-xs">None</p>;
          }

          return (
            <ul className="list-disc space-y-1 text-muted-foreground text-xs">
              {flags.map(({ key, label }) => (
                <li key={key}>{label}</li>
              ))}
            </ul>
          );
        },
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

              <ClaimUpdateDialog
                claim={row.original}
                onSuccess={onClaimsChange}
                trigger={
                  <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                    <div>
                      <EditIcon className="mr-2 h-4 w-4" />
                      Update
                    </div>
                  </DropdownMenuItem>
                }
              />

              <ClaimDeleteDialog
                claimId={row.original.id}
                claimName={row.original.name}
                claimLocked={row.original.locked}
                onSuccess={onClaimsChange}
                trigger={
                  <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                    <div>
                      <Trash2Icon className="mr-2 h-4 w-4" />
                      Delete
                    </div>
                  </DropdownMenuItem>
                }
              />
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, [onClaimsChange]);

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
