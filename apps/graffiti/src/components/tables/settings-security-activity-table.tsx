import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { USER_SECURITY_AUDIT_LOG_MAP } from "@graffiti/shared/constants/auth.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { useRouter } from "@void/react";
import type { DateTimeFormatOptions } from "luxon";
import { DateTime } from "luxon";
import { useMemo } from "react";
import { useListView, useView, useViews } from "react-fate";
import { UAParser } from "ua-parser-js";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { toHref } from "~/client/href";
import {
  SecurityAuditLogListView,
  SecurityAuditLogsPageView,
  SecurityAuditLogView,
  securityAuditLogsRequest,
} from "~/client/viewer/views";

import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

const dateFormat: DateTimeFormatOptions = {
  ...DateTime.DATETIME_SHORT,
  hourCycle: "h12",
};

export type SettingsSecurityActivityTableProps = {
  mode: FatePageMode;
};

export const SettingsSecurityActivityTable = ({ mode }: SettingsSecurityActivityTableProps) => {
  const router = useRouter();
  const pathname = router.path;
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const isMounted = useIsMounted();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const { securityAuditLogs: logsPageRef } = usePageRequest(
    securityAuditLogsRequest({
      page: parsedSearchParams.page,
      perPage: parsedSearchParams.perPage,
    }),
    { mode },
  );

  const logsPage = useView(SecurityAuditLogsPageView, logsPageRef);
  const [items = []] = useListView(SecurityAuditLogListView, logsPage?.logs);
  const logs = useViews(
    SecurityAuditLogView,
    items.map(({ node }) => node),
  );

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: [...logs],
    perPage: logsPage?.perPage ?? 10,
    currentPage: logsPage?.currentPage ?? 1,
    totalPages: logsPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    const parser = new UAParser();

    return [
      {
        header: "Date",
        accessorKey: "createdAt",
        // The server does not know the browser's time zone, so the date waits for hydration.
        cell: ({ row }) => (isMounted ? formatDate(row.original.createdAt, dateFormat) : null),
      },
      {
        header: "Device",
        cell: ({ row }) => {
          if (!row.original.userAgent) {
            return "N/A";
          }

          parser.setUA(row.original.userAgent);

          const result = parser.getResult();

          let output = result.os.name;

          if (!output) {
            return "N/A";
          }

          if (result.os.version) {
            output += ` (${result.os.version})`;
          }

          return output;
        },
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
        header: "IP Address",
        accessorKey: "ipAddress",
        cell: ({ row }) => row.original.ipAddress ?? "N/A",
      },
      {
        header: "Action",
        accessorKey: "type",
        cell: ({ row }) => USER_SECURITY_AUDIT_LOG_MAP[row.original.type],
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)["data"][number]>>;
  }, [isMounted]);

  return (
    <DataTable
      columns={columns}
      data={results.data}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
      hasFilters={parsedSearchParams.page !== undefined || parsedSearchParams.perPage !== undefined}
      onClearFilters={async () => router.visit(toHref(pathname ?? "/"))}
    >
      {(table) => <DataTablePagination table={table} />}
    </DataTable>
  );
};
