import { logger } from "@graffiti/shared/utils/logger.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { TableCell } from "@graffiti/ui/primitives/table";
import { Text } from "@mantine/core";
import { DateTime } from "luxon";
import { useMemo, useState } from "react";

import { authClient } from "../../../../../src/client/auth-client";
import { useAuthClientData } from "../../../../../src/client/use-auth-client-data";
import { SettingsHeader } from "../../../../../src/components/general/settings-header";

import classes from "../../../../../src/components/pages/settings/settings-pages.module.css";

export default function SettingsSecurityLinkedAccounts() {
  const { data, isLoading, isLoadingError, refetch } = useAuthClientData(async () => {
    const { data: accounts, error } = await authClient.listAccounts();

    if (error) {
      throw new Error(error.message);
    }

    return accounts;
  });

  const results = data ?? [];

  const columns = useMemo(() => {
    return [
      {
        header: "Provider",
        accessorKey: "providerId",
        cell: ({ row }) => row.original.providerId,
      },
      {
        header: "Linked At",
        accessorKey: "createdAt",
        cell: ({ row }) =>
          row.original.createdAt
            ? DateTime.fromJSDate(new Date(row.original.createdAt)).toRelative()
            : "Unknown",
      },
      {
        id: "actions",
        cell: ({ row }) => (
          <AccountUnlinkDialog
            accountId={row.original.id}
            provider={row.original.providerId}
            onSuccess={refetch}
          />
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)[number]>>;
  }, []);

  return (
    <div>
      <SettingsHeader
        title="Linked Accounts"
        subtitle="View and manage all login methods linked to your account."
      />

      <Sections>
        <Section>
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
                    <SkeletonLine width={160} />
                  </TableCell>
                  <TableCell>
                    <SkeletonLine width={96} />
                  </TableCell>
                  <TableCell>
                    <SkeletonLine width={64} height={30} />
                  </TableCell>
                </>
              ),
            }}
          />
        </Section>
      </Sections>
    </div>
  );
}

type AccountUnlinkDialogProps = {
  accountId: string;
  provider: string;
  onSuccess: () => Promise<void>;
};

const AccountUnlinkDialog = ({ accountId, onSuccess, provider }: AccountUnlinkDialogProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const handleRevoke = async () => {
    setIsLoading(true);
    setHasFailed(false);

    try {
      const { error } = await authClient.unlinkAccount({
        accountId,
      });

      if (error) {
        throw new Error(error.message);
      }

      await onSuccess();
    } catch (error) {
      logger.error(error);

      setHasFailed(true);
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

          <DialogDescription className={classes.spacedTop}>
            You are about to remove the{" "}
            <Text span fw={600}>
              {provider}
            </Text>{" "}
            login method from your account.
          </DialogDescription>
        </DialogHeader>

        <ControlNote>{hasFailed && "Failed to unlink account"}</ControlNote>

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
