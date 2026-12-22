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
import { TableCell } from '@graffiti/ui/primitives/table';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Group, List, Skeleton, Text } from '@mantine/core';
import { DotsThreeIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';
import { Suspense, useMemo } from 'react';
import { useListView, useRefetch, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import {
  SubscriptionClaimListView,
  SubscriptionClaimsPageView,
  SubscriptionClaimView,
  parseSubscriptionClaimJson,
} from '~/client/admin/teams-views';
import { useSubscriptionClaimsRequest } from '~/client/admin/use-subscription-claims-request';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import { ClaimDeleteDialog } from '../dialogs/claim-delete-dialog';
import { ClaimUpdateDialog } from '../dialogs/claim-update-dialog';
import classes from './tables.module.css';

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
        cell: ({ row }) => <Link href={`/admin/teams?query=claim:${row.original.id}`}>{row.original.name}</Link>,
      },
      {
        header: 'Feature Flags',
        cell: ({ row }) => {
          const flags = Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).filter(({ key }) => row.original.flags[key]);

          if (flags.length === 0) {
            return (
              <Text c="dimmed" size="xs">
                None
              </Text>
            );
          }

          return (
            <List size="xs" c="dimmed" spacing={4}>
              {flags.map(({ key, label }) => (
                <List.Item key={key}>{label}</List.Item>
              ))}
            </List>
          );
        },
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <DotsThreeIcon size={20} className={classes.dimmedIcon} />
            </DropdownMenuTrigger>

            <DropdownMenuContent className={classes.menu} align="start" forceMount>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>

              <ClaimUpdateDialog
                claim={row.original}
                onSuccess={onClaimsChange}
                trigger={
                  <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                    <div>
                      <PencilSimpleIcon size={16} className={classes.itemIcon} />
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
                      <TrashIcon size={16} className={classes.itemIcon} />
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
                <Group justify="flex-end">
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
