import { useSession } from '@graffiti/lib/client-only/providers/session';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Box, Group } from '@mantine/core';
import { DateTime } from 'luxon';
import { useMemo, useState } from 'react';
import { UAParser } from 'ua-parser-js';

import { logger } from '@graffiti/lib/utils/logger';
import { authClient } from '../../../../../src/client/auth-client';
import { useAuthClientData } from '../../../../../src/client/use-auth-client-data';
import { SessionLogoutAllDialog } from '../../../../../src/components/dialogs/session-logout-all-dialog';
import { SettingsHeader } from '../../../../../src/components/general/settings-header';
import classes from '../../../../../src/components/pages/settings/settings-pages.module.css';

const parser = new UAParser();

type ActiveSession = {
  id: string;
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

export default function SettingsSecuritySessions() {
  const { data, isLoading, isLoadingError, refetch } = useAuthClientData(async () => {
    const { data: sessions, error } = await authClient.listSessions();

    if (error) {
      throw new Error(error.message);
    }

    const activeSessions: Array<ActiveSession> = sessions;

    return activeSessions;
  });

  const { session } = useSession();

  const results = data ?? [];

  const columns = useMemo(() => {
    return [
      {
        header: 'Device',
        accessorKey: 'userAgent',
        cell: ({ row }) => {
          const userAgent = row.original.userAgent || '';
          parser.setUA(userAgent);

          const result = parser.getResult();
          const browser = result.browser.name || 'Unknown';
          const os = result.os.name || 'Unknown';
          const isCurrentSession = row.original.id === String(session?.id);

          return (
            <Group gap="xs">
              <span>
                {browser} ({os})
              </span>
              {isCurrentSession && <Badge>Current</Badge>}
            </Group>
          );
        },
      },
      {
        header: 'IP Address',
        accessorKey: 'ipAddress',
        cell: ({ row }) => row.original.ipAddress || 'Unknown',
      },
      {
        header: 'Last Active',
        accessorKey: 'updatedAt',
        cell: ({ row }) => DateTime.fromJSDate(new Date(row.original.updatedAt)).toRelative(),
      },
      {
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) => DateTime.fromJSDate(new Date(row.original.createdAt)).toRelative(),
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <SessionRevokeButton
            sessionToken={row.original.token}
            isCurrentSession={row.original.id === String(session?.id)}
            onSuccess={refetch}
          />
        ),
      },
    ] satisfies Array<DataTableColumnDef<ActiveSession>>;
  }, []);

  return (
    <div>
      <SettingsHeader title="Active sessions" subtitle="View and manage all active sessions for your account.">
        <SessionLogoutAllDialog onSuccess={refetch} disabled={results.length === 1 || isLoading} />
      </SettingsHeader>

      <Box mt="md">
        <SessionsTable columns={columns} data={results} isLoading={isLoading} isLoadingError={isLoadingError} />
      </Box>
    </div>
  );
}

type SessionsTableProps = {
  columns: Array<DataTableColumnDef<ActiveSession>>;
  data: Array<ActiveSession>;
  isLoading: boolean;
  isLoadingError: boolean;
};

const SessionsTable = ({ columns, data, isLoading, isLoadingError }: SessionsTableProps) => {
  return (
    <DataTable
      columns={columns}
      data={data}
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
              <Skeleton className={classes.skeletonWide} />
            </TableCell>
            <TableCell>
              <Skeleton className={classes.skeletonNarrow} />
            </TableCell>
            <TableCell>
              <Skeleton className={classes.skeletonNarrow} />
            </TableCell>
            <TableCell>
              <Skeleton className={classes.skeletonNarrow} />
            </TableCell>
            <TableCell>
              <Skeleton className={classes.skeletonButton} />
            </TableCell>
          </>
        ),
      }}
    />
  );
};

type SessionRevokeButtonProps = {
  sessionToken: string;
  isCurrentSession: boolean;
  onSuccess: () => Promise<void>;
};

const SessionRevokeButton = ({ sessionToken, isCurrentSession, onSuccess }: SessionRevokeButtonProps) => {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const handleRevoke = async () => {
    setIsLoading(true);
    try {
      const { error } = await authClient.revokeSession({
        token: sessionToken,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (isCurrentSession) {
        window.location.assign('/signin');

        return;
      }

      if (!isCurrentSession) {
        await onSuccess();
      }

      toast({
        title: 'Session revoked',
      });
    } catch (error) {
      logger.error(error);

      toast({
        title: 'Error',
        description: 'Failed to revoke session',
        variant: 'destructive',
      });
    }

    setIsLoading(false);
  };

  return (
    <Button variant="destructive" size="sm" onClick={handleRevoke} loading={isLoading}>
      Revoke
    </Button>
  );
};
