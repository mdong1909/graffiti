import { logger } from "@graffiti/shared/utils/logger.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Button, Table, Text } from "@mantine/core";
import { LinkBreakIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useState } from "react";

import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { useAuthClientData } from "../../../../../src/client/account/use-auth-client-data";
import { authClient } from "../../../../../src/client/auth/auth-client";
import { SettingsHeader } from "../../../../../src/client/settings/settings-header";
import { YourSettingsPage } from "../../../../../src/client/settings/settings-page";

export default function SettingsSecurityLinkedAccounts() {
  const { data, isLoading, isLoadingError, refetch } = useAuthClientData(async () => {
    const { data: accounts, error } = await authClient.listAccounts();

    if (error) {
      throw new Error(error.message);
    }

    return accounts;
  });

  const results = data ?? [];

  const columns = [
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

  return (
    <YourSettingsPage isSubpage>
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
                    <Table.Td>
                      <SkeletonLine width={160} />
                    </Table.Td>
                    <Table.Td>
                      <SkeletonLine width={96} />
                    </Table.Td>
                    <Table.Td>
                      <SkeletonLine width={64} height={30} />
                    </Table.Td>
                  </>
                ),
              }}
            />
          </Section>
        </Sections>
      </div>
    </YourSettingsPage>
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
    <>
      <DialogTrigger onOpen={() => !isLoading && setOpen(true)}>
        <Button color="red" size="xs">
          Unlink
        </Button>
      </DialogTrigger>
      <Dialog
        opened={open}
        onClose={() => !isLoading && setOpen(false)}
        icon={LinkBreakIcon}
        title="Are you sure?"
        description={
          <>
            You are about to remove the{" "}
            <Text span fw={600}>
              {provider}
            </Text>{" "}
            login method from your account.
          </>
        }
        footer={
          <>
            <Button type="button" variant="default" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <LoadingButton
              color="red"
              loading={isLoading}
              loadingLabel="Unlinking…"
              onClick={handleRevoke}
            >
              Unlink
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <ControlNote>{hasFailed && "Failed to unlink account"}</ControlNote>
        </FormSection>
      </Dialog>
    </>
  );
};
