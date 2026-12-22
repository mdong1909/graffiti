import type { TDocumentAuditLog } from '@graffiti/lib/types/document-audit-logs';
import { formatDocumentAuditLogAction } from '@graffiti/lib/utils/document-audit-logs';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@graffiti/ui/primitives/dialog';
import { TableCell } from '@graffiti/ui/primitives/table';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Skeleton, Stack } from '@mantine/core';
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
import classes from './tables.module.css';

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
                <p className={classes.truncate} title={row.original.name}>
                  {row.original.name}
                </p>
              )}

              {row.original.email && (
                <p className={classes.truncate} title={row.original.email}>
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
              <Skeleton h={16} w={48} radius="xl" />
            </TableCell>
            <TableCell className={classes.skeletonCellHalf}>
              <Stack gap={0}>
                <Skeleton h={16} w="33%" maw={128} />
                <Skeleton mt={4} h={16} w="50%" maw={192} />
              </Stack>
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={48} radius="xl" />
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={40} radius="xl" />
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={40} radius="xl" />
            </TableCell>
            <TableCell>
              <Skeleton h={16} w={32} radius="xl" />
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
        <DialogContent className={classes.wideDialog}>
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
          </DialogHeader>

          {selectedAuditLog && (
            <div className={classes.jsonBox}>
              <div className={classes.jsonCopy}>
                <CopyTextButton
                  value={JSON.stringify(selectedAuditLog, null, 2)}
                  onCopySuccess={() => toast({ title: 'Copied to clipboard' })}
                />
              </div>

              <pre className={classes.json}>{JSON.stringify(selectedAuditLog, null, 2)}</pre>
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
