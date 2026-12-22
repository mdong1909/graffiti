import type { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { Box, Group, Paper, Stack, Text } from "@mantine/core";
import { CircleNotchIcon, TrendUpIcon, UsersIcon } from "@phosphor-icons/react";
import { Link, useNavigation } from "@void/react";
import { useTransition } from "react";

import { DateRangeFilter } from "~/components/filters/date-range-filter";
import { DocumentStatus } from "~/components/general/document/document-status";
import type { TeamDetailedInsights } from "~/server/admin/get-team-detailed-insights";

import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

import classes from "./tables.module.css";

type TeamInsightsTableProps = {
  insights: TeamDetailedInsights;
  page: number;
  perPage: number;
  dateRange: DateRange;
  view: "users" | "documents";
};

export const TeamInsightsTable = ({
  insights,
  page,
  perPage,
  dateRange,
  view,
}: TeamInsightsTableProps) => {
  const [isPending, startTransition] = useTransition();
  const navigation = useNavigation();
  const updateSearchParams = useUpdateSearchParams();

  const isLoading = isPending || navigation.state === "loading";

  const onPaginationChange = (newPage: number, newPerPage: number) => {
    startTransition(() => {
      updateSearchParams({
        page: newPage,
        perPage: newPerPage,
      });
    });
  };

  const handleViewChange = (newView: "users" | "documents") => {
    startTransition(() => {
      updateSearchParams({
        view: newView,
        page: 1,
      });
    });
  };

  const usersColumns = [
    {
      header: () => <span className={classes.nowrap}>Name</span>,
      accessorKey: "name",
      cell: ({ row }) => (
        <Link className={classes.cellLink} href={`/admin/users/${row.original.id}`}>
          {row.getValue<string>("name") || row.getValue<string>("email")}
        </Link>
      ),
      size: 220,
    },
    {
      header: () => <span className={classes.nowrap}>Email</span>,
      accessorKey: "email",
      cell: ({ row }) => <span className={classes.cellText}>{row.getValue("email")}</span>,
      size: 260,
    },
    {
      header: () => <span className={classes.nowrap}>Documents Created</span>,
      accessorKey: "documentCount",
      cell: ({ row }) => Number(row.getValue("documentCount")),
      size: 180,
    },
    {
      header: () => <span className={classes.nowrap}>Documents Completed</span>,
      accessorKey: "signedDocumentCount",
      cell: ({ row }) => Number(row.getValue("signedDocumentCount")),
      size: 180,
    },
    {
      header: () => <span className={classes.nowrap}>Joined</span>,
      accessorKey: "createdAt",
      cell: ({ row }) => formatDate(new Date(row.getValue("createdAt"))),
      size: 160,
    },
  ] satisfies Array<DataTableColumnDef<(typeof insights.users)[number]>>;

  const documentsColumns = [
    {
      header: () => <span className={classes.nowrap}>Title</span>,
      accessorKey: "title",
      cell: ({ row }) => (
        <Link
          className={cn(classes.cellLink, classes.maxWidthWide)}
          href={`/admin/documents/${row.original.id}`}
          title={row.getValue<string>("title")}
        >
          {row.getValue("title")}
        </Link>
      ),
      size: 200,
    },
    {
      header: () => <span className={classes.nowrap}>Status</span>,
      accessorKey: "status",
      cell: ({ row }) => <DocumentStatus status={row.getValue<ExtendedDocumentStatus>("status")} />,
      size: 120,
    },
    {
      header: () => <span className={classes.nowrap}>Team</span>,
      accessorKey: "teamName",
      cell: ({ row }) => (
        <span
          className={cn(classes.cellText, classes.maxWidthNarrow)}
          title={row.getValue<string>("teamName")}
        >
          {row.getValue("teamName")}
        </span>
      ),
      size: 150,
    },
    {
      header: () => <span className={classes.nowrap}>Created</span>,
      accessorKey: "createdAt",
      cell: ({ row }) => formatDate(new Date(row.getValue("createdAt"))),
      size: 140,
    },
    {
      header: () => <span className={classes.nowrap}>Completed</span>,
      accessorKey: "completedAt",
      cell: ({ row }) => {
        const completedAt = row.getValue<Date | null>("completedAt");

        return completedAt ? formatDate(new Date(completedAt)) : "-";
      },
      size: 140,
    },
  ] satisfies Array<DataTableColumnDef<(typeof insights.documents)[number]>>;

  const getCurrentData = (): Array<unknown> => {
    switch (view) {
      case "users":
        return insights.users;
      case "documents":
        return insights.documents;
      default:
        return [];
    }
  };

  const getCurrentColumns = (): Array<DataTableColumnDef<unknown>> => {
    switch (view) {
      case "users":
        // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- TanStack column defs are invariant in their row type; each view's columns match the data it renders.
        return usersColumns as unknown as Array<DataTableColumnDef<unknown>>;
      case "documents":
        // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- TanStack column defs are invariant in their row type; each view's columns match the data it renders.
        return documentsColumns as unknown as Array<DataTableColumnDef<unknown>>;
      default:
        return [];
    }
  };

  return (
    <Box pos="relative">
      {insights.summary && (
        <div className={classes.summaryGrid}>
          <SummaryCard icon={UsersIcon} title="Members" value={insights.summary.totalMembers} />
          <SummaryCard
            icon={TrendUpIcon}
            title="Documents Completed"
            value={`${insights.summary.volumeThisPeriod}/${insights.summary.documentsThisPeriod}`}
          />
        </div>
      )}

      <Group justify="space-between" mb="lg">
        <Group gap="xs">
          <Button
            variant={view === "users" ? "default" : "outline"}
            onClick={() => handleViewChange("users")}
            disabled={isLoading}
          >
            Users
          </Button>
          <Button
            variant={view === "documents" ? "default" : "outline"}
            onClick={() => handleViewChange("documents")}
            disabled={isLoading}
          >
            Documents
          </Button>
        </Group>
        <DateRangeFilter currentRange={dateRange} />
      </Group>

      <div className={view === "documents" ? classes.clip : undefined}>
        <DataTable<unknown, unknown>
          columns={getCurrentColumns()}
          data={getCurrentData()}
          perPage={perPage}
          currentPage={page}
          totalPages={insights.totalPages}
          onPaginationChange={onPaginationChange}
        >
          {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
        </DataTable>
      </div>

      {isLoading && (
        <div className={classes.loadingOverlay}>
          <CircleNotchIcon size={32} className={classes.spinner} />
        </div>
      )}
    </Box>
  );
};

const SummaryCard = ({
  icon: Icon,
  title,
  value,
  subtitle,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: number | string;
  subtitle?: string;
}) => (
  <Paper withBorder radius="lg" px="md" py="sm">
    <Group align="flex-start" gap="xs" wrap="nowrap">
      <Icon className={classes.summaryIcon} />
      <Stack gap="xs" mt={-2}>
        <Text size="sm" fw={500} c="dimmed">
          {title}
        </Text>
        <Text fz={24} fw={700}>
          {value}
        </Text>
        {subtitle && (
          <Text size="xs" c="dimmed">
            {subtitle}
          </Text>
        )}
      </Stack>
    </Group>
  </Paper>
);
