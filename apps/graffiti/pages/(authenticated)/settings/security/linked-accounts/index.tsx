import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import type { QueryObserverResult } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useMemo, useState } from 'react';

import { logger } from '@graffiti/lib/utils/logger';

import { authClient } from '../../../../../src/client/auth-client';
import { SettingsHeader } from '../../../../../src/components/general/settings-header';

export default function SettingsSecurityLinkedAccounts() {
  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['linked-accounts'],
    queryFn: async () => {
      const { data: accounts, error } = await authClient.listAccounts();

      if (error) {
        throw new Error(error.message);
      }

      return accounts;
    },
  });

  const results = data ?? [];

  const columns = useMemo(() => {
    return [
      {
        header: 'Provider',
        accessorKey: 'providerId',
        cell: ({ row }) => row.original.providerId,
      },
      {
        header: 'Linked At',
        accessorKey: 'createdAt',
        cell: ({ row }) =>
          row.original.createdAt ? DateTime.fromJSDate(new Date(row.original.createdAt)).toRelative() : 'Unknown',
      },
      {
        id: 'actions',
        cell: ({ row }) => (
          <AccountUnlinkDialog accountId={row.original.id} provider={row.original.providerId} onSuccess={refetch} />
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)[number]>>;
  }, []);

  return (
    <div>
      <SettingsHeader title="Linked Accounts" subtitle="View and manage all login methods linked to your account." />

      <div className="mt-4">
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
                  <Skeleton className="h-4 w-40 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-24 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-8 w-16 rounded" />
                </TableCell>
              </>
            ),
          }}
        />
      </div>
    </div>
  );
}

type AccountUnlinkDialogProps = {
  accountId: string;
  provider: string;
  onSuccess: () => Promise<QueryObserverResult>;
};

const AccountUnlinkDialog = ({ accountId, onSuccess, provider }: AccountUnlinkDialogProps) => {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const handleRevoke = async () => {
    setIsLoading(true);

    try {
      const { error } = await authClient.unlinkAccount({
        accountId,
      });

      if (error) {
        throw new Error(error.message);
      }

      await onSuccess();

      toast({
        title: 'Account unlinked',
      });
    } catch (error) {
      logger.error(error);

      toast({
        title: 'Error',
        description: 'Failed to unlink account',
        variant: 'destructive',
      });
    }

    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isLoading && setOpen(value)}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          Unlink
        </Button>
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to remove the <span className="font-semibold">{provider}</span> login method from your
            account.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>

          <Button variant="destructive" loading={isLoading} onClick={handleRevoke}>
            Unlink
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
