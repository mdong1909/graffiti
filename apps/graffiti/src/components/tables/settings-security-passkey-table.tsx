import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { TableCell } from '@graffiti/ui/primitives/table';
import { Group, Skeleton } from '@mantine/core';
import { DateTime } from 'luxon';
import { useMemo } from 'react';
import { authClient } from '../../client/auth-client';

import { SettingsSecurityPasskeyTableActions } from './settings-security-passkey-table-actions';

export type SettingsSecurityPasskeyTableProps = {
  passkeys: Array<UserPasskey> | undefined;
  isLoading: boolean;
  isLoadingError: boolean;
  onChange: () => Promise<void>;
};

export const SettingsSecurityPasskeyTable = ({
  passkeys,
  isLoading,
  isLoadingError,
  onChange,
}: SettingsSecurityPasskeyTableProps) => {
  const results = passkeys ?? [];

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
            passkeyId={row.original.id}
            passkeyName={row.original.name ?? 'Unnamed passkey'}
            onChange={onChange}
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
              <Skeleton h={16} w={80} radius="xl" />
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={48} radius="xl" />
            </TableCell>
            <TableCell>
              <Group gap="xs">
                <Skeleton h={32} w={64} radius="sm" />
                <Skeleton h={32} w={64} radius="sm" />
              </Group>
            </TableCell>
          </>
        ),
      }}
    />
  );
};

/**
 * One of the viewer's passkeys, as Better Auth lists them.
 */
type UserPasskey = NonNullable<Awaited<ReturnType<typeof listPasskeys>>>[number];

/**
 * The viewer's passkeys, for `useAuthClientData`.
 */
export const listPasskeys = async () => {
  const { data: passkeys, error } = await authClient.passkey.listUserPasskeys();

  if (error) {
    throw new Error(error.message);
  }

  return passkeys;
};
