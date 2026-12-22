import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { findRecipientByEmail } from "@graffiti/shared/utils/recipients.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import type { DataTableColumnDef, RowSelectionState } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { SkeletonAvatar, SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { TableCell } from "@graffiti/ui/primitives/table";
import { useSession } from "@graffiti/ui/providers/session";
import { Box, Group } from "@mantine/core";
import { CircleNotchIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { DateTime } from "luxon";
import { useMemo, useTransition } from "react";
import { match } from "ts-pattern";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";

import { DocumentStatus } from "../document-status";
import type { TDocumentRow } from "../records";
import { useDocumentsSearchParams } from "./documents-search-params";
import { DocumentsTableActionButton } from "./documents-table-action-button";
import { DocumentsTableActionDropdown } from "./documents-table-action-dropdown";
import { StackAvatarsWithTooltip } from "./stack-avatars-with-tooltip";

import classes from "../../../../client/ui/tables.module.css";

export type DocumentsTableProps = {
  data?: {
    data: Array<TDocumentRow>;
    perPage: number;
    currentPage: number;
    totalPages: number;
  };
  isLoading?: boolean;
  isLoadingError?: boolean;
  enableSelection?: boolean;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
};

type DocumentsTableRow = TDocumentRow;

export const DocumentsTable = ({
  data,
  isLoading,
  isLoadingError,
  enableSelection,
  rowSelection,
  onRowSelectionChange,
}: DocumentsTableProps) => {
  const team = useCurrentTeam();

  // The session reload hands back a new team object. Keyed on the object, the columns would be rebuilt,
  // every cell would remount as a new component, and an open row menu would close under the user.
  const teamUrl = team?.url;
  const teamEmail = hasPermission(team.currentTeamRole, "esignature.send")
    ? team.teamEmail?.email
    : undefined;
  const [isPending, startTransition] = useTransition();

  const [, setSearchParams] = useDocumentsSearchParams();

  // The server renders this table in UTC; the dates wait for the browser's time zone so hydration matches.
  const isMounted = useIsMounted();

  const columns = useMemo(() => {
    const cols: Array<DataTableColumnDef<DocumentsTableRow>> = [];

    if (enableSelection) {
      cols.push({
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            disabled={table.getRowModel().rows.length === 0}
            aria-label="Select all"
            onClick={(e) => e.stopPropagation()}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label="Select row"
            onClick={(e) => e.stopPropagation()}
          />
        ),
        enableSorting: false,
        enableHiding: false,
        size: 40,
      });
    }

    cols.push(
      {
        header: "Created",
        accessorKey: "createdAt",
        cell: ({ row }) =>
          isMounted
            ? formatDate(row.original.createdAt, { ...DateTime.DATETIME_SHORT, hourCycle: "h12" })
            : null,
      },
      {
        header: "Title",
        cell: ({ row }) => (
          <DataTableTitle row={row.original} teamUrl={teamUrl} teamEmail={teamEmail} />
        ),
      },
      {
        id: "sender",
        header: "Sender",
        cell: ({ row }) => row.original.user.name ?? row.original.user.email,
      },
      {
        header: "Recipient",
        accessorKey: "recipient",
        cell: ({ row }) => (
          <StackAvatarsWithTooltip
            recipients={row.original.recipients}
            documentStatus={row.original.status}
          />
        ),
      },
      {
        header: "Status",
        accessorKey: "status",
        cell: ({ row }) => <DocumentStatus status={row.original.status} />,
        size: 140,
      },
      {
        header: "Actions",
        cell: ({ row }) =>
          (!row.original.deletedAt || isDocumentCompleted(row.original.status)) && (
            <Group gap="md" wrap="nowrap">
              <DocumentsTableActionButton row={row.original} />
              <DocumentsTableActionDropdown row={row.original} />
            </Group>
          ),
      },
    );

    return cols;
  }, [teamUrl, teamEmail, enableSelection, isMounted]);

  const onPaginationChange = (page: number, perPage: number) => {
    startTransition(() => {
      void setSearchParams({
        page,
        perPage,
      });
    });
  };

  const results = data ?? {
    data: [],
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  };

  return (
    <Box pos="relative">
      <DataTable
        columns={columns}
        data={results.data}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        onPaginationChange={onPaginationChange}
        columnVisibility={{
          sender: team !== undefined,
        }}
        error={{
          enable: isLoadingError || false,
        }}
        skeleton={{
          enable: isLoading || false,
          rows: 5,
          component: (
            <>
              {enableSelection && (
                <TableCell>
                  <SkeletonLine width={16} height={16} />
                </TableCell>
              )}
              <TableCell>
                <SkeletonLine width={160} />
              </TableCell>
              <TableCell>
                <SkeletonLine width={80} />
              </TableCell>
              <TableCell className={classes.skeletonCell}>
                <SkeletonAvatar size={40} />
              </TableCell>
              <TableCell>
                <SkeletonLine width={80} />
              </TableCell>
              <TableCell>
                <SkeletonLine width={96} height={36} />
              </TableCell>
            </>
          ),
        }}
        enableRowSelection={enableSelection}
        rowSelection={rowSelection}
        onRowSelectionChange={onRowSelectionChange}
        getRowId={(row) => row.envelopeId}
      >
        {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
      </DataTable>

      {isPending && (
        <div className={classes.loadingOverlay}>
          <CircleNotchIcon size={32} className={classes.spinner} />
        </div>
      )}
    </Box>
  );
};

type DataTableTitleProps = {
  row: DocumentsTableRow;
  teamUrl: string;
  teamEmail?: string;
};

const DataTableTitle = ({ row, teamUrl, teamEmail }: DataTableTitleProps) => {
  const { user } = useSession();

  const recipient = findRecipientByEmail({
    recipients: row.recipients,
    userEmail: user.email,
    teamEmail,
  });

  const isOwner = row.user.id === user.id;
  const isRecipient = !!recipient;
  const isCurrentTeamDocument = teamUrl && row.team?.url === teamUrl;

  const documentsPath = formatDocumentsPath(teamUrl);
  const formatPath = `${documentsPath}/${row.envelopeId}`;

  return match({
    isOwner,
    isRecipient,
    isCurrentTeamDocument,
  })
    .with({ isOwner: true }, { isCurrentTeamDocument: true }, () => (
      <Link href={toHref(formatPath)} title={row.title} className={classes.titleLink}>
        {row.title}
      </Link>
    ))
    .with({ isRecipient: true }, () => (
      <Link href={`/sign/${recipient?.token}`} title={row.title} className={classes.titleLink}>
        {row.title}
      </Link>
    ))
    .otherwise(() => <span className={classes.titleLink}>{row.title}</span>);
};
