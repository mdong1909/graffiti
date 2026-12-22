import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { formatDocumentAuditLogAction } from "@graffiti/shared/utils/document-audit-logs.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { TableCell } from "@graffiti/ui/primitives/table";
import { Skeleton, Stack } from "@mantine/core";
import type { DateTimeFormatOptions } from "luxon";
import { DateTime } from "luxon";
import { useEffect, useMemo, useState } from "react";
import { useFateClient, useListView, useView, useViews } from "react-fate";
import type { ViewRef } from "react-fate";
import { UAParser } from "ua-parser-js";

import { toDocumentAuditLog } from "~/client/envelope/records";
import {
  DocumentAuditLogListView,
  DocumentAuditLogsPageView,
  DocumentAuditLogView,
  documentAuditLogsRequest,
} from "~/client/envelope/views";
import { useCurrentTeam } from "~/providers/team";

import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

import classes from "./tables.module.css";

export type DocumentLogsTableProps = {
  envelopeId: string;
  userId?: number;
};

const dateFormat: DateTimeFormatOptions = {
  ...DateTime.DATETIME_SHORT,
  hourCycle: "h12",
};

export const DocumentLogsTable = ({ envelopeId, userId }: DocumentLogsTableProps) => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const fate = useFateClient();
  const team = useCurrentTeam();

  const [pageRef, setPageRef] = useState<AuditLogsPageRef>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingError, setIsLoadingError] = useState(false);

  const { page, perPage } = parsedSearchParams;

  useEffect(() => {
    let isCurrent = true;

    // The table keeps showing the last page while the next one loads, as it did with tRPC's placeholder data.
    fate
      .request(
        documentAuditLogsRequest(team.url, {
          envelopeId,
          page,
          perPage,
        }),
        { mode: "network-only" },
      )
      .then(({ documentAuditLogs }) => {
        if (isCurrent) {
          setPageRef(documentAuditLogs);
          setIsLoadingError(documentAuditLogs === null);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setIsLoadingError(true);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [fate, team.url, envelopeId, page, perPage]);

  const auditLogsPage = useView(DocumentAuditLogsPageView, pageRef);
  const [items = []] = useListView(DocumentAuditLogListView, auditLogsPage?.logs);
  const logs = useViews(
    DocumentAuditLogView,
    items.map(({ node }) => node),
  );

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = auditLogsPage
    ? {
        data: logs.map(toDocumentAuditLog).filter((log) => log !== null),
        perPage: auditLogsPage.perPage,
        currentPage: auditLogsPage.currentPage,
        totalPages: auditLogsPage.totalPages,
      }
    : {
        data: [],
        perPage: 10,
        currentPage: 1,
        totalPages: 1,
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
        cell: ({ row }) => (
          <span>{formatDocumentAuditLogAction(row.original, userId).description}</span>
        ),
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
    ] satisfies Array<DataTableColumnDef<TDocumentAuditLog>>;
  }, []);

  return (
    <DataTable
      columns={columns}
      data={results.data}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
      error={{
        enable: isLoadingError,
      }}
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
          </>
        ),
      }}
    >
      {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
    </DataTable>
  );
};

type AuditLogsPageRef = ViewRef<"DocumentAuditLogsPage"> | null;
