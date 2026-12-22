import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { Box, Group, Text } from "@mantine/core";
import { WarningIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { DateTime } from "luxon";
import { useMemo, useState } from "react";
import { useFateClient, useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import {
  AdminResultView,
  AdminUnsealedDocumentListView,
  AdminUnsealedDocumentsPageView,
  AdminUnsealedDocumentView,
  adminUnsealedDocumentsRequest,
} from "~/client/admin/documents-views";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useSearchParams } from "~/client/use-search-params";
import { useUpdateSearchParams } from "~/client/use-update-search-params";
import { SettingsHeader } from "~/components/general/settings-header";
import { parseAdminDocumentsSearchParams } from "~/shared/admin-documents-search-params";

import type { Props } from "./index.server";

import classes from "~/components/pages/admin/admin-pages.module.css";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export default function AdminUnsealedDocumentsPage(page: Props) {
  return (
    <AppFatePage {...page} record="admin-unsealed-documents">
      {(mode) => <AdminUnsealedDocumentsPageContent mode={mode} />}
    </AppFatePage>
  );
}

const AdminUnsealedDocumentsPageContent = ({ mode }: { mode: FatePageMode }) => {
  const fate = useFateClient();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [isResealing, setIsResealing] = useState(false);
  const [resealResult, setResealResult] = useState<{ id: string; isTriggered: boolean } | null>(
    null,
  );

  const request = adminUnsealedDocumentsRequest(parseAdminDocumentsSearchParams(searchParams));

  const { adminUnsealedDocuments: documentsPageRef } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const documentsPage = useView(AdminUnsealedDocumentsPageView, documentsPageRef);
  const [items = []] = useListView(AdminUnsealedDocumentListView, documentsPage?.documents);
  const documents = useViews(
    AdminUnsealedDocumentView,
    items.map(({ node }) => node),
  );

  const resealDocument = async (id: string) => {
    setIsResealing(true);
    setResealResult(null);

    try {
      await unwrapMutation(
        fate.mutations.adminDocument.reseal({
          input: {
            id,
          },
          view: AdminResultView,
        }),
      );

      setResealResult({ id, isTriggered: true });

      void refetch();
    } catch {
      setResealResult({ id, isTriggered: false });
    } finally {
      setIsResealing(false);
    }
  };

  const results = {
    data: [...documents],
    perPage: documentsPage?.perPage ?? 20,
    currentPage: documentsPage?.currentPage ?? 1,
    totalPages: documentsPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: "Title",
        accessorKey: "title",
        cell: ({ row }) => {
          return (
            <Link
              href={`/admin/documents/${row.original.id}`}
              className={cn(classes.titleLink, classes.titleLinkWide)}
            >
              {row.original.title}
            </Link>
          );
        },
      },
      {
        header: "Owner",
        accessorKey: "ownerEmail",
        cell: ({ row }) => (
          <Text component="div" c="dimmed" size="sm">
            <div>{row.original.ownerName}</div>
            <div>{row.original.ownerEmail}</div>
          </Text>
        ),
      },
      {
        header: "Last Signed",
        accessorKey: "lastSignedAt",
        cell: ({ row }) => {
          if (!row.original.lastSignedAt) {
            return (
              <Text span c="dimmed" inherit>
                -
              </Text>
            );
          }

          return formatDate(row.original.lastSignedAt, {
            dateStyle: "medium",
            timeStyle: "short",
          });
        },
      },
      {
        header: "Stuck For",
        accessorKey: "stuckDuration",
        cell: ({ row }) => {
          if (!row.original.lastSignedAt) {
            return (
              <Text span c="dimmed" inherit>
                -
              </Text>
            );
          }

          const signedAt = DateTime.fromJSDate(new Date(row.original.lastSignedAt));
          const stuckMs = Date.now() - signedAt.toMillis();
          const isOld = stuckMs > SIX_HOURS_MS;
          const label = signedAt.toRelative() ?? "";

          return <Badge variant={isOld ? "destructive" : "warning"}>{label}</Badge>;
        },
      },
      {
        header: "Created",
        accessorKey: "createdAt",
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: "Actions",
        accessorKey: "actions",
        cell: ({ row }) => {
          const result = resealResult?.id === row.original.id ? resealResult : null;

          return (
            <Group gap="sm" wrap="nowrap">
              <Button
                variant="outline"
                size="sm"
                disabled={isResealing}
                onClick={() => void resealDocument(row.original.id)}
              >
                Reseal
              </Button>

              {result && (
                <ControlNote tone={result.isTriggered ? "positive" : "error"}>
                  {result.isTriggered ? "Seal job triggered" : "Failed to trigger seal"}
                </ControlNote>
              )}
            </Group>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)["data"][number]>>;
  }, [isResealing, resealResult]);

  const onPaginationChange = (newPage: number, newPerPage: number) => {
    updateSearchParams({
      page: newPage,
      perPage: newPerPage,
    });
  };

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={
          <Group component="span" gap="xs">
            <WarningIcon size={24} className={classes.titleIcon} />
            Unsealed Documents
          </Group>
        }
        subtitle="Documents where all recipients have signed but the document has not been sealed. Documents stuck for more than 6 hours are no longer retried by the sweep job."
      />

      <Box pos="relative" mt="md">
        <DataTable
          columns={columns}
          data={results.data}
          perPage={results.perPage}
          currentPage={results.currentPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
        >
          {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
        </DataTable>
      </Box>
    </div>
  );
};
