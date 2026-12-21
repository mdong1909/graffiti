import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useMemo } from 'react';
import { authClient } from '../../client/auth-client';

import { SettingsSecurityPasskeyTableActions } from './settings-security-passkey-table-actions';

export const SettingsSecurityPasskeyTable = () => {
  const { data, isLoading, isLoadingError } = useQuery({
    queryKey: ['passkeys'],
    queryFn: async () => {
      const { data: passkeys, error } = await authClient.passkey.listUserPasskeys();

      if (error) {
        throw new Error(error.message);
      }

      return passkeys;
    },
  });

  const results = data ?? [];

  const columns = useMemo(() => {
    return [
      {
        header: 'Name',
        accessorKey: 'name',
      },
      {
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) =>
          row.original.createdAt ? DateTime.fromJSDate(new Date(row.original.createdAt)).toRelative() : 'Unknown',
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <SettingsSecurityPasskeyTableActions
            className="justify-end"
            passkeyId={row.original.id}
            passkeyName={row.original.name ?? 'Unnamed passkey'}
          />
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)[number]>>;
  }, []);

  return (
    <DataTable
      columns={columns}
      data={results}
      hasFilters={false}
      error={{
        enable: isLoadingError,
      }}
      skeleton={{
        enable: isLoading,
        rows: 3,
        component: (
          <>
            <TableCell>
              <Skeleton className="h-4 w-20 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-12 rounded-full" />
            </TableCell>
            <TableCell>
              <div className="flex flex-row space-x-2">
                <Skeleton className="h-8 w-16 rounded" />
                <Skeleton className="h-8 w-16 rounded" />
              </div>
            </TableCell>
          </>
        ),
      }}
    />
  );
};
