import { trpc } from '@documenso/trpc/react';
import type { TGetApiTokensResponse } from '@documenso/trpc/server/api-token-router/get-api-tokens.types';
import { Alert, AlertDescription, AlertTitle } from '@documenso/ui/primitives/alert';
import { Badge } from '@documenso/ui/primitives/badge';
import { Button } from '@documenso/ui/primitives/button';
import { DataTable } from '@documenso/ui/primitives/data-table';
import type { DataTableColumnDef } from '@documenso/ui/primitives/data-table';
import { Skeleton } from '@documenso/ui/primitives/skeleton';
import { TableCell } from '@documenso/ui/primitives/table';
import { TeamMemberRole } from '@prisma/client';
import { useMemo } from 'react';

import { formatDate } from '@documenso/lib/utils/format-date';
import { TokenCreateDialog } from '~/components/dialogs/token-create-dialog';
import TokenDeleteDialog from '~/components/dialogs/token-delete-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { useOptionalCurrentTeam } from '~/providers/team';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('API Tokens');
}

export default function ApiTokensPage() {
  const team = useOptionalCurrentTeam();

  const isUnauthorized = !!team && team.currentTeamRole !== TeamMemberRole.ADMIN;

  const {
    data: tokens,
    isLoading,
    isError,
  } = trpc.apiToken.getMany.useQuery(undefined, {
    enabled: !isUnauthorized,
  });

  const columns = useMemo(() => {
    return [
      {
        header: 'Name',
        cell: ({ row }) => <span className="font-medium text-foreground">{row.original.name}</span>,
      },
      {
        header: 'Created',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Expires',
        cell: ({ row }) => {
          if (!row.original.expires) {
            return <span className="text-muted-foreground">Never</span>;
          }

          if (row.original.expires < new Date()) {
            return (
              <Badge variant="destructive" size="small">
                Expired
              </Badge>
            );
          }

          return formatDate(row.original.expires);
        },
      },
      {
        header: 'Last Used',
        cell: ({ row }) => {
          if (!row.original.lastUsedAt) {
            return <span className="text-muted-foreground">Never</span>;
          }

          return <span className="text-foreground">{formatDate(row.original.lastUsedAt)}</span>;
        },
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <TokenDeleteDialog token={row.original}>
            <Button variant="destructive">Delete</Button>
          </TokenDeleteDialog>
        ),
      },
    ] satisfies Array<DataTableColumnDef<TGetApiTokensResponse[number]>>;
  }, []);

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="API Tokens"
        subtitle={
          <>
            Create and manage API tokens. See our{' '}
            <a
              className="text-primary underline"
              href="https://docs.documenso.com/developers/public-api"
              target="_blank"
              rel="noopener noreferrer"
            >
              documentation
            </a>{' '}
            for more information.
          </>
        }
      >
        {!isUnauthorized && <TokenCreateDialog />}
      </SettingsHeader>

      {isUnauthorized ? (
        <Alert className="flex flex-col items-center justify-between gap-4 p-6 md:flex-row" variant="warning">
          <div>
            <AlertTitle>Unauthorized</AlertTitle>
            <AlertDescription className="mr-2">You need to be an admin to manage API tokens.</AlertDescription>
          </div>
        </Alert>
      ) : (
        <DataTable
          columns={columns}
          data={tokens ?? []}
          perPage={0}
          currentPage={0}
          totalPages={0}
          error={{
            enable: isError,
          }}
          emptyState={
            <div className="flex h-60 flex-col items-center justify-center gap-y-4 text-muted-foreground/60">
              <p>You have no API tokens yet. Your tokens will be shown here once you create them.</p>
            </div>
          }
          skeleton={{
            enable: isLoading,
            rows: 3,
            component: (
              <>
                <TableCell>
                  <Skeleton className="h-4 w-24 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-16 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-16 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-16 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-12 rounded-full" />
                </TableCell>
              </>
            ),
          }}
        />
      )}
    </div>
  );
}
