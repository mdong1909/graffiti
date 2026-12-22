import { useSession } from "@graffiti/lib/client-only/providers/session";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { TableCell } from "@graffiti/ui/primitives/table";
import { Group } from "@mantine/core";
import { DateTime } from "luxon";
import { useMemo, useState } from "react";
import { UAParser } from "ua-parser-js";

import { logger } from "@graffiti/lib/utils/logger";
import { authClient } from "../../../../../src/client/auth-client";
import { useAuthClientData } from "../../../../../src/client/use-auth-client-data";
import { SessionLogoutAllDialog } from "../../../../../src/components/dialogs/session-logout-all-dialog";
import { SettingsHeader } from "../../../../../src/components/general/settings-header";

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
              {isCurrentSession && <Badge>Current</Badge>}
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
  }, []);

  return (
    <div>
      <SettingsHeader
        title="Active sessions"
        subtitle="View and manage all active sessions for your account."
      >
        <SessionLogoutAllDialog onSuccess={refetch} disabled={results.length === 1 || isLoading} />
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
              <SkeletonLine width={160} />
            </TableCell>
            <TableCell>
              <SkeletonLine width={96} />
            </TableCell>
            <TableCell>
              <SkeletonLine width={96} />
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

      <Button variant="destructive" size="sm" onClick={handleRevoke} loading={isLoading}>
        Revoke
      </Button>
    </Group>
  );
};
