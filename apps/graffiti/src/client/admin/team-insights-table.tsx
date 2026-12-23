import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Box, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { CircleNotchIcon, TrendUpIcon, UsersIcon } from "@phosphor-icons/react";
import { Link, useNavigation } from "@void/react";
import { clsx } from "clsx";
import { useTransition } from "react";

import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";
import { DataTablePagination } from "~/client/ui/data-table-pagination";
import type { TeamDetailedInsights } from "~/server/admin/get-team-detailed-insights";
import { DocumentStatus } from "~/tools/esignature/documents/document-status";

import { useUpdateSearchParams } from "../url/use-update-search-params";
import { DateRangeFilter } from "./date-range-filter";

import classes from "../ui/tables.module.css";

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
          {row.original.name || row.original.email}
        </Link>
      ),
      size: 220,
    },
    {
      header: () => <span className={classes.nowrap}>Email</span>,
      accessorKey: "email",
      cell: ({ row }) => <span className={classes.cellText}>{row.original.email}</span>,
      size: 260,
    },
    {
      header: () => <span className={classes.nowrap}>Documents Created</span>,
      accessorKey: "documentCount",
      cell: ({ row }) => Number(row.original.documentCount),
      size: 180,
    },
    {
      header: () => <span className={classes.nowrap}>Documents Completed</span>,
      accessorKey: "signedDocumentCount",
      cell: ({ row }) => Number(row.original.signedDocumentCount),
      size: 180,
    },
    {
      header: () => <span className={classes.nowrap}>Joined</span>,
      accessorKey: "createdAt",
      cell: ({ row }) => formatDate(new Date(row.original.createdAt)),
      size: 160,
    },
  ] satisfies Array<DataTableColumnDef<(typeof insights.users)[number]>>;

  const documentsColumns = [
    {
      header: () => <span className={classes.nowrap}>Title</span>,
      accessorKey: "title",
      cell: ({ row }) => (
        <Link
          className={clsx(classes.cellLink, classes.maxWidthWide)}
          href={`/admin/documents/${row.original.id}`}
          title={row.original.title}
        >
          {row.original.title}
        </Link>
      ),
      size: 200,
    },
    {
      header: () => <span className={classes.nowrap}>Status</span>,
      accessorKey: "status",
      cell: ({ row }) => <DocumentStatus status={row.original.status} />,
      size: 120,
    },
    {
      header: () => <span className={classes.nowrap}>Created</span>,
      accessorKey: "createdAt",
      cell: ({ row }) => formatDate(new Date(row.original.createdAt)),
      size: 140,
    },
    {
      header: () => <span className={classes.nowrap}>Completed</span>,
      accessorKey: "completedAt",
      cell: ({ row }) => {
        const completedAt = row.original.completedAt;

        return completedAt ? formatDate(new Date(completedAt)) : "-";
      },
      size: 140,
    },
  ] satisfies Array<DataTableColumnDef<(typeof insights.documents)[number]>>;

  const pagination = {
    perPage,
    currentPage: page,
    totalPages: insights.totalPages,
    onPaginationChange,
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
            variant={view === "users" ? "filled" : "default"}
            onClick={() => handleViewChange("users")}
            disabled={isLoading}
          >
            Users
          </Button>
          <Button
            variant={view === "documents" ? "filled" : "default"}
            onClick={() => handleViewChange("documents")}
            disabled={isLoading}
          >
            Documents
          </Button>
        </Group>
        <DateRangeFilter currentRange={dateRange} />
      </Group>

      {view === "users" ? (
        <DataTable columns={usersColumns} data={insights.users} {...pagination}>
          {(table) => <DataTablePagination table={table} />}
        </DataTable>
      ) : (
        <div className={classes.clip}>
          <DataTable columns={documentsColumns} data={insights.documents} {...pagination}>
            {(table) => <DataTablePagination table={table} />}
          </DataTable>
        </div>
      )}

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
