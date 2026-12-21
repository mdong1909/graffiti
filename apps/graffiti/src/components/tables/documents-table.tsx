import { useSession } from '@graffiti/lib/client-only/providers/session';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { findRecipientByEmail } from '@graffiti/lib/utils/recipients';
import { formatDocumentsPath } from '@graffiti/lib/utils/teams';
import { Checkbox } from '@graffiti/ui/primitives/checkbox';
import type { DataTableColumnDef, RowSelectionState } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { Link } from '@void/react';
import { Loader } from 'lucide-react';
import { DateTime } from 'luxon';
import { useMemo, useTransition } from 'react';
import { match } from 'ts-pattern';
import type { TDocumentRow } from '~/client/envelope/records';
import { toHref } from '~/client/href';

import { DocumentStatus } from '~/components/general/document/document-status';
import { useCurrentTeam } from '~/providers/team';
import { useDocumentsSearchParams } from '~/utils/documents-search-params';

import { useIsMounted } from '@graffiti/lib/client-only/hooks/use-is-mounted';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { StackAvatarsWithTooltip } from '../general/stack-avatars-with-tooltip';
import { DocumentsTableActionButton } from './documents-table-action-button';
import { DocumentsTableActionDropdown } from './documents-table-action-dropdown';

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
  const teamEmail = team?.teamEmail?.email;
  const [isPending, startTransition] = useTransition();

  const [, setSearchParams] = useDocumentsSearchParams();

  // The server renders this table in UTC; the dates wait for the browser's time zone so hydration matches.
  const isMounted = useIsMounted();

  const columns = useMemo(() => {
    const cols: Array<DataTableColumnDef<DocumentsTableRow>> = [];

    if (enableSelection) {
      cols.push({
        id: 'select',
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
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) =>
          isMounted ? formatDate(row.original.createdAt, { ...DateTime.DATETIME_SHORT, hourCycle: 'h12' }) : null,
      },
      {
        header: 'Title',
        cell: ({ row }) => <DataTableTitle row={row.original} teamUrl={teamUrl} teamEmail={teamEmail} />,
      },
      {
        id: 'sender',
        header: 'Sender',
        cell: ({ row }) => row.original.user.name ?? row.original.user.email,
      },
      {
        header: 'Recipient',
        accessorKey: 'recipient',
        cell: ({ row }) => (
          <StackAvatarsWithTooltip recipients={row.original.recipients} documentStatus={row.original.status} />
        ),
      },
      {
        header: 'Status',
        accessorKey: 'status',
        cell: ({ row }) => <DocumentStatus status={row.original.status} />,
        size: 140,
      },
      {
        header: 'Actions',
        cell: ({ row }) =>
          (!row.original.deletedAt || isDocumentCompleted(row.original.status)) && (
            <div className="flex items-center gap-x-4">
              <DocumentsTableActionButton row={row.original} />
              <DocumentsTableActionDropdown row={row.original} />
            </div>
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
    <div className="relative">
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
                  <Skeleton className="h-4 w-4 rounded" />
                </TableCell>
              )}
              <TableCell>
                <Skeleton className="h-4 w-40 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-20 rounded-full" />
              </TableCell>
              <TableCell className="py-4">
                <div className="flex w-full flex-row items-center">
                  <Skeleton className="h-10 w-10 flex-shrink-0 rounded-full" />
                </div>
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-20 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-10 w-24 rounded" />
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
        <div className="absolute inset-0 flex items-center justify-center bg-background/50">
          <Loader className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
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
      <Link
        href={toHref(formatPath)}
        title={row.title}
        className="block max-w-[10rem] truncate font-medium hover:underline md:max-w-[20rem]"
      >
        {row.title}
      </Link>
    ))
    .with({ isRecipient: true }, () => (
      <Link
        href={`/sign/${recipient?.token}`}
        title={row.title}
        className="block max-w-[10rem] truncate font-medium hover:underline md:max-w-[20rem]"
      >
        {row.title}
      </Link>
    ))
    .otherwise(() => (
      <span className="block max-w-[10rem] truncate font-medium hover:underline md:max-w-[20rem]">{row.title}</span>
    ));
};
