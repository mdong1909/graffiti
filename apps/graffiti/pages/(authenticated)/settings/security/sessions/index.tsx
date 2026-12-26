import { logger } from "@graffiti/shared/utils/logger.ts";
import { Badge } from "@graffiti/ui/Badge";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Group, Table } from "@mantine/core";
import { DateTime } from "luxon";
import { useState } from "react";
import { UAParser } from "ua-parser-js";

import { useSession } from "~/client/auth/session";
import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";

import { SessionLogoutAllDialog } from "../../../../../src/client/account/session-logout-all-dialog";
import { useAuthClientData } from "../../../../../src/client/account/use-auth-client-data";
import { authClient } from "../../../../../src/client/auth/auth-client";
import { SettingsHeader } from "../../../../../src/client/settings/settings-header";
import { YourSettingsPage } from "../../../../../src/client/settings/settings-page";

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

  const columns = [
    {
      header: "Device",
      accessorKey: "userAgent",
      cell: ({ row }) => {
        const userAgent = row.original.userAgent || "";
        parser.setUA(userAgent);

        const result = parser.getResult();
        const browser = result.browser.name || "Unknown";
        const os = result.os.name || "Unknown";
        const isCurrentSession = row.original.id === String(session?.id);

        return (
          <Group gap="xs">
            <span>
              {browser} ({os})
            </span>
            {isCurrentSession && <Badge tone="positive">Current</Badge>}
          </Group>
        );
      },
    },
    {
      header: "IP Address",
      accessorKey: "ipAddress",
      cell: ({ row }) => row.original.ipAddress || "Unknown",
    },
    {
      header: "Last Active",
      accessorKey: "updatedAt",
      cell: ({ row }) => DateTime.fromJSDate(new Date(row.original.updatedAt)).toRelative(),
    },
    {
      header: "Created",
      accessorKey: "createdAt",
      cell: ({ row }) => DateTime.fromJSDate(new Date(row.original.createdAt)).toRelative(),
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <SessionRevokeButton
          sessionToken={row.original.token}
          isCurrentSession={row.original.id === String(session?.id)}
          onSuccess={refetch}
        />
      ),
    },
  ] satisfies Array<DataTableColumnDef<ActiveSession>>;

  return (
    <YourSettingsPage isSubpage>
      <div>
        <SettingsHeader
          title="Active sessions"
          subtitle="View and manage all active sessions for your account."
        >
          <SessionLogoutAllDialog
            onSuccess={refetch}
            disabled={results.length === 1 || isLoading}
          />
        </SettingsHeader>

        <Sections>
          <Section>
            <SessionsTable
              columns={columns}
              data={results}
              isLoading={isLoading}
              isLoadingError={isLoadingError}
            />
          </Section>
        </Sections>
      </div>
    </YourSettingsPage>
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
            <Table.Td>
              <SkeletonLine width={160} />
            </Table.Td>
            <Table.Td>
              <SkeletonLine width={96} />
            </Table.Td>
            <Table.Td>
              <SkeletonLine width={96} />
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
  );
};

type SessionRevokeButtonProps = {
  sessionToken: string;
  isCurrentSession: boolean;
  onSuccess: () => Promise<void>;
};

const SessionRevokeButton = ({
  sessionToken,
  isCurrentSession,
  onSuccess,
}: SessionRevokeButtonProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const handleRevoke = async () => {
    setIsLoading(true);
    setHasFailed(false);
    try {
      const { error } = await authClient.revokeSession({
        token: sessionToken,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (isCurrentSession) {
        window.location.assign("/signin");

        return;
      }

      if (!isCurrentSession) {
        await onSuccess();
      }
    } catch (error) {
      logger.error(error);

      setHasFailed(true);
    }

    setIsLoading(false);
  };

  return (
    <Group gap="sm" justify="flex-end" wrap="nowrap">
      <ControlNote>{hasFailed && "Failed to revoke session"}</ControlNote>

      <LoadingButton
        color="red"
        size="xs"
        onClick={handleRevoke}
        loading={isLoading}
        loadingLabel="Revoking…"
      >
        Revoke
      </LoadingButton>
    </Group>
  );
};
