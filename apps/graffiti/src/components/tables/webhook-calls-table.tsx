import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { WebhookCallStatus } from "@graffiti/shared/records/enums.ts";
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from "@graffiti/shared/types/webhook-event.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/primitives/badge";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { Input } from "@graffiti/ui/primitives/input";
import { MultiSelectCombobox } from "@graffiti/ui/primitives/multi-select-combobox";
import { Tabs, TabsList, TabsTrigger } from "@graffiti/ui/primitives/tabs";
import { Group, Text } from "@mantine/core";
import { CaretRightIcon, CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { useMemo } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { toHref } from "~/client/href";
import {
  WebhookCallListView,
  WebhookCallsPageView,
  WebhookCallView,
  webhookCallsRequest,
} from "~/client/webhook/views";
import { WebhookLogsSheet } from "~/components/general/webhook-logs-sheet";
import { parseWebhookCallsSearchParams } from "~/shared/webhook-calls-search-params";

import { useQueryInput } from "../../../src/client/use-query-input";
import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

import classes from "./tables.module.css";

export type WebhookCallsTableProps = {
  webhookId: string;
  /**
   * The filter lists the document events, so it is hidden for the external 2FA endpoint.
   */
  hasEventFilter?: boolean;
};

export const WebhookCallsTable = ({ webhookId, hasEventFilter = true }: WebhookCallsTableProps) => {
  const pathname = useRouter().path;
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [searchQuery, setSearchQuery] = useQueryInput("query");

  const parsedSearchParams = parseWebhookCallsSearchParams(searchParams);

  const { webhookCalls: callsPageRef } = usePageRequest(
    webhookCallsRequest({
      webhookId,
      ...parsedSearchParams,
    }),
  );

  const callsPage = useView(WebhookCallsPageView, callsPageRef);
  const [items = []] = useListView(WebhookCallListView, callsPage?.calls);
  const calls = useViews(
    WebhookCallView,
    items.map(({ node }) => node),
  );

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: calls,
    perPage: callsPage?.perPage ?? 10,
    currentPage: callsPage?.currentPage ?? 1,
    totalPages: callsPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: "Status",
        accessorKey: "status",

        cell: ({ row }) => (
          <Badge variant={row.original.status === "SUCCESS" ? "default" : "destructive"}>
            {row.original.status === "SUCCESS" ? (
              <CheckCircleIcon size={12} weight="bold" className={classes.badgeIcon} />
            ) : (
              <XCircleIcon size={12} weight="bold" className={classes.badgeIcon} />
            )}
            {row.original.responseCode}
          </Badge>
        ),
      },
      {
        header: "Event",
        accessorKey: "eventType",
        cell: ({ row }) => (
          <div>
            <Text size="sm" fw={600}>
              {row.original.eventType}
            </Text>
            <Text size="xs" c="dimmed">
              {row.original.id}
            </Text>
          </div>
        ),
      },
      {
        header: "Sent",
        accessorKey: "createdAt",
        cell: ({ row }) => (
          <Group justify="space-between" gap="xs" wrap="nowrap">
            <p>
              {formatDate(row.original.createdAt, {
                timeStyle: "short",
                dateStyle: "short",
              })}
            </p>

            <div className={classes.revealOnRowHover}>
              <CaretRightIcon size={16} />
            </div>
          </Group>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)["data"][number]>>;
  }, []);

  const getTabHref = (value: string) => {
    const params = new URLSearchParams(searchParams);

    params.set("status", value);

    if (value === "") {
      params.delete("status");
    }

    if (params.has("page")) {
      params.delete("page");
    }

    let path = pathname;

    if (params.toString()) {
      path += `?${params.toString()}`;
    }

    return toHref(path);
  };

  return (
    <>
      <div>
        <Group justify="space-between" gap="md" mb="md" wrap="nowrap">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID"
          />

          {hasEventFilter && <WebhookEventCombobox />}

          <Tabs value={parsedSearchParams.status || ""} className={classes.noShrink}>
            <TabsList>
              <TabsTrigger className={classes.statusTab} value="" asChild>
                <Link href={getTabHref("")}>All</Link>
              </TabsTrigger>
              <TabsTrigger className={classes.statusTab} value="SUCCESS" asChild>
                <Link href={getTabHref(WebhookCallStatus.SUCCESS)}>Success</Link>
              </TabsTrigger>
              <TabsTrigger className={classes.statusTab} value="FAILED" asChild>
                <Link href={getTabHref(WebhookCallStatus.FAILED)}>Failed</Link>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </Group>

        <DataTable
          columns={columns}
          data={[...results.data]}
          perPage={results.perPage}
          currentPage={results.currentPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
          onRowClick={(row) =>
            WebhookLogsSheet.call({
              webhookCall: row,
            })
          }
          rowClassName={classes.clickableRow}
        >
          {(table) =>
            results.totalPages > 1 && (
              <DataTablePagination additionalInformation="VisibleCount" table={table} />
            )
          }
        </DataTable>
      </div>

      <WebhookLogsSheet.Root />
    </>
  );
};

const WebhookEventCombobox = () => {
  const router = useRouter();
  const pathname = router.path;
  const [searchParams] = useSearchParams();

  const isMounted = useIsMounted();

  const events = (searchParams?.get("events") ?? "").split(",").filter((value) => value !== "");

  const comboBoxOptions = WEBHOOK_DOCUMENT_EVENT_TYPES.map((event) => ({
    label: event,
    value: event,
  }));

  const onChange = (newEvents: Array<string>) => {
    if (!pathname) {
      return;
    }

    const params = new URLSearchParams(searchParams?.toString());

    params.set("events", newEvents.join(","));

    if (newEvents.length === 0) {
      params.delete("events");
    }

    void router.visit(toHref(`${pathname}?${params.toString()}`), { preserveScroll: true });
  };

  return (
    <MultiSelectCombobox
      emptySelectionPlaceholder={
        <Text span c="dimmed" inherit>
          <span className={classes.faint}>Events:</span> All
        </Text>
      }
      enableClearAllButton={true}
      inputPlaceholder="Search"
      loading={!isMounted}
      options={comboBoxOptions}
      selectedValues={events}
      onChange={onChange}
    />
  );
};
