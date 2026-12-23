import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { formatDocumentAuditLogAction } from "@graffiti/shared/utils/document-audit-logs.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button, Skeleton, Stack, Table } from "@mantine/core";
import { ListIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import type { DateTimeFormatOptions } from "luxon";
import { Suspense, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";
import { UAParser } from "ua-parser-js";

import {
  AdminDocumentAuditLogListView,
  AdminDocumentAuditLogView,
  AdminDocumentAuditLogsPageView,
  adminDocumentAuditLogsRequest,
  parseAdminAuditLog,
} from "~/client/admin/documents-views";
import { CopyTextButton } from "~/client/ui/copy-text-button";
import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";
import { DataTablePagination } from "~/client/ui/data-table-pagination";
import { useSearchParams } from "~/client/url/use-search-params";
import { useUpdateSearchParams } from "~/client/url/use-update-search-params";
import { parseAdminDocumentsSearchParams } from "~/shared/admin-documents-search-params";

import classes from "../ui/tables.module.css";

export type AdminDocumentLogsTableProps = {
  envelopeId: string;
};

const dateFormat: DateTimeFormatOptions = {
  ...DateTime.DATETIME_SHORT,
  hourCycle: "h12",
};

export const AdminDocumentLogsTable = ({ envelopeId }: AdminDocumentLogsTableProps) => {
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
        header: "Time",
        accessorKey: "createdAt",
        cell: ({ row }) => formatDate(row.original.createdAt, dateFormat),
      },
      {
        header: "User",
        accessorKey: "name",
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
        header: "Action",
        accessorKey: "type",
        cell: ({ row }) => <span>{formatDocumentAuditLogAction(row.original).description}</span>,
      },
      {
        header: "IP Address",
        accessorKey: "ipAddress",
      },
      {
        header: "Browser",
        cell: ({ row }) => {
          if (!row.original.userAgent) {
            return "N/A";
          }

          parser.setUA(row.original.userAgent);

          const result = parser.getResult();

          return result.browser.name ?? "N/A";
        },
      },
      {
        header: "",
        id: "actions",
        cell: ({ row }) => (
          <Button variant="transparent" size="xs" onClick={() => setSelectedAuditLog(row.original)}>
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
            <Table.Td>
              <Skeleton h={16} w={48} radius="xl" />
            </Table.Td>
            <Table.Td className={classes.skeletonCellHalf}>
              <Stack gap={0}>
                <Skeleton h={16} w="33%" maw={128} />
                <Skeleton mt={4} h={16} w="50%" maw={192} />
              </Stack>
            </Table.Td>
            <Table.Td>
              <Skeleton h={16} w={48} radius="xl" />
            </Table.Td>
            <Table.Td>
              <Skeleton h={16} w={40} radius="xl" />
            </Table.Td>
            <Table.Td>
              <Skeleton h={16} w={40} radius="xl" />
            </Table.Td>
            <Table.Td>
              <Skeleton h={16} w={32} radius="xl" />
            </Table.Td>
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

      <Dialog
        opened={selectedAuditLog !== null}
        onClose={() => setSelectedAuditLog(null)}
        icon={ListIcon}
        title="Audit Log Details"
      >
        <FormSection>
          {selectedAuditLog && (
            <div className={classes.jsonBox}>
              <div className={classes.jsonCopy}>
                <CopyTextButton value={JSON.stringify(selectedAuditLog, null, 2)} />
              </div>

              <pre className={classes.json}>{JSON.stringify(selectedAuditLog, null, 2)}</pre>
            </div>
          )}
        </FormSection>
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
