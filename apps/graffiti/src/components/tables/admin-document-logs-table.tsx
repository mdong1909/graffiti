import type { TDocumentAuditLog } from '@graffiti/lib/types/document-audit-logs';
import { formatDocumentAuditLogAction } from '@graffiti/lib/utils/document-audit-logs';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@graffiti/ui/primitives/dialog';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import type { DateTimeFormatOptions } from 'luxon';
import { DateTime } from 'luxon';
import { Suspense, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useListView, useRequest, useView, useViews } from 'react-fate';
import { UAParser } from 'ua-parser-js';

import {
  AdminDocumentAuditLogListView,
  AdminDocumentAuditLogsPageView,
  AdminDocumentAuditLogView,
  adminDocumentAuditLogsRequest,
  parseAdminAuditLog,
} from '~/client/admin/documents-views';
import { useSearchParams } from '~/client/use-search-params';
import { useUpdateSearchParams } from '~/client/use-update-search-params';
import { parseAdminDocumentsSearchParams } from '~/shared/admin-documents-search-params';

export type AdminDocumentLogsTableProps = {
  envelopeId: string;
};

const dateFormat: DateTimeFormatOptions = {
  ...DateTime.DATETIME_SHORT,
  hourCycle: 'h12',
};

export const AdminDocumentLogsTable = ({ envelopeId }: AdminDocumentLogsTableProps) => {
  const { toast } = useToast();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [selectedAuditLog, setSelectedAuditLog] = useState<TDocumentAuditLog | null>(null);

  const request = adminDocumentAuditLogsRequest({
    envelopeId,
    ...parseAdminDocumentsSearchParams(searchParams),
  });

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const columns = useMemo(() => {
    const parser = new UAParser();

    return [
      {
        header: 'Time',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt, dateFormat),
      },
      {
        header: 'User',
        accessorKey: 'name',
        cell: ({ row }) =>
          row.original.name || row.original.email ? (
            <div>
              {row.original.name && (
                <p className="truncate" title={row.original.name}>
                  {row.original.name}
                </p>
              )}

              {row.original.email && (
                <p className="truncate" title={row.original.email}>
                  {row.original.email}
                </p>
              )}
            </div>
          ) : (
            <p>N/A</p>
          ),
      },
      {
        header: 'Action',
        accessorKey: 'type',
        cell: ({ row }) => <span>{formatDocumentAuditLogAction(row.original).description}</span>,
      },
      {
        header: 'IP Address',
        accessorKey: 'ipAddress',
      },
      {
        header: 'Browser',
        cell: ({ row }) => {
          if (!row.original.userAgent) {
            return 'N/A';
          }

          parser.setUA(row.original.userAgent);

          const result = parser.getResult();

          return result.browser.name ?? 'N/A';
        },
      },
      {
        header: '',
        id: 'actions',
        cell: ({ row }) => (
          <Button variant="link" size="sm" onClick={() => setSelectedAuditLog(row.original)}>
            View JSON
          </Button>
        ),
      },
    ] satisfies Array<DataTableColumnDef<TDocumentAuditLog>>;
  }, []);

  const renderTable = (results: AuditLogResults, isLoading: boolean) => (
    <DataTable
      columns={columns}
      data={results.data}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
      skeleton={{
        enable: isLoading,
        rows: 3,
        component: (
          <>
            <TableCell>
              <Skeleton className="h-4 w-12 rounded-full" />
            </TableCell>
            <TableCell className="w-1/2 py-4 pr-4">
              <div className="ml-2 flex flex-grow flex-col">
                <Skeleton className="h-4 w-1/3 max-w-[8rem]" />
                <Skeleton className="mt-1 h-4 w-1/2 max-w-[12rem]" />
              </div>
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-12 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-10 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-10 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-8 rounded-full" />
            </TableCell>
          </>
        ),
      }}
    >
      {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
    </DataTable>
  );

  return (
    <>
      <Suspense fallback={renderTable(EMPTY_RESULTS, true)}>
        <AuditLogsPage request={request}>{(results) => renderTable(results, false)}</AuditLogsPage>
      </Suspense>

      <Dialog open={selectedAuditLog !== null} onOpenChange={() => setSelectedAuditLog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
          </DialogHeader>

          {selectedAuditLog && (
            <div className="group relative">
              <div className="absolute top-2 right-2 opacity-0 transition-opacity group-hover:opacity-100">
                <CopyTextButton
                  value={JSON.stringify(selectedAuditLog, null, 2)}
                  onCopySuccess={() => toast({ title: 'Copied to clipboard' })}
                />
              </div>

              <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-muted/50 p-4 font-mono text-foreground text-xs leading-relaxed">
                {JSON.stringify(selectedAuditLog, null, 2)}
              </pre>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

type AuditLogResults = {
  data: Array<TDocumentAuditLog>;
  perPage: number;
  currentPage: number;
  totalPages: number;
};

const EMPTY_RESULTS: AuditLogResults = {
  data: [],
  perPage: 10,
  currentPage: 1,
  totalPages: 1,
};

const AuditLogsPage = ({
  request,
  children,
}: {
  request: ReturnType<typeof adminDocumentAuditLogsRequest>;
  children: (results: AuditLogResults) => ReactNode;
}) => {
  const { adminDocumentAuditLogs: auditLogsPageRef } = useRequest(request);

  const auditLogsPage = useView(AdminDocumentAuditLogsPageView, auditLogsPageRef);
  const [items = []] = useListView(AdminDocumentAuditLogListView, auditLogsPage?.auditLogs);
  const auditLogs = useViews(
    AdminDocumentAuditLogView,
    items.map(({ node }) => node),
  );

  return children({
    data: auditLogs.map(({ auditLog }) => parseAdminAuditLog(auditLog)),
    perPage: auditLogsPage?.perPage ?? EMPTY_RESULTS.perPage,
    currentPage: auditLogsPage?.currentPage ?? EMPTY_RESULTS.currentPage,
    totalPages: auditLogsPage?.totalPages ?? EMPTY_RESULTS.totalPages,
  });
};
