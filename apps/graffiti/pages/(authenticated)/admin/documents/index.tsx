import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { Avatar, AvatarFallback } from "@graffiti/ui/primitives/avatar";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { Input } from "@graffiti/ui/primitives/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { Box, Stack } from "@mantine/core";
import { Link } from "@void/react";
import { useDeferredValue, useMemo, useState } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import {
  AdminDocumentListView,
  AdminDocumentsPageView,
  AdminDocumentView,
  adminDocumentsRequest,
} from "~/client/admin/documents-views";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { useSearchParams } from "~/client/use-search-params";
import { useUpdateSearchParams } from "~/client/use-update-search-params";
import { DocumentStatus } from "~/components/general/document/document-status";
import { SettingsHeader } from "~/components/general/settings-header";
import { parseAdminDocumentsSearchParams } from "~/shared/admin-documents-search-params";

import type { Props } from "./index.server";

import classes from "~/components/pages/admin/admin-pages.module.css";

export default function AdminDocumentsPage(page: Props) {
  return (
    <AppFatePage {...page} record="admin-documents">
      {(mode) => <AdminDocumentsPageContent mode={mode} />}
    </AppFatePage>
  );
}

const AdminDocumentsPageContent = ({ mode }: { mode: FatePageMode }) => {
  const [searchParams] = useSearchParams();

  const updateSearchParams = useUpdateSearchParams();

  const urlTerm = searchParams.get("term") ?? "";

  const [term, setTerm] = useState(urlTerm);
  const [prevUrlTerm, setPrevUrlTerm] = useState(urlTerm);

  if (urlTerm !== prevUrlTerm) {
    setPrevUrlTerm(urlTerm);
    setTerm(urlTerm);
  }

  const debouncedTerm = useDebouncedValue(term, 500);

  // While the next search loads, the deferred term keeps the last results on screen instead of suspending the page.
  const shownTerm = useDeferredValue(debouncedTerm);

  const { adminDocuments: documentsPageRef } = usePageRequest(
    adminDocumentsRequest({
      query: shownTerm || undefined,
      ...parseAdminDocumentsSearchParams(searchParams),
    }),
    { mode },
  );

  const documentsPage = useView(AdminDocumentsPageView, documentsPageRef);
  const [items = []] = useListView(AdminDocumentListView, documentsPage?.documents);
  const documents = useViews(
    AdminDocumentView,
    items.map(({ node }) => node),
  );

  const results = {
    data: [...documents],
    perPage: documentsPage?.perPage ?? 20,
    currentPage: documentsPage?.currentPage ?? 1,
    totalPages: documentsPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: "Created",
        accessorKey: "createdAt",
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: "Title",
        accessorKey: "title",
        cell: ({ row }) => {
          return (
            <Link href={`/admin/documents/${row.original.id}`} className={classes.titleLink}>
              {row.original.title}
            </Link>
          );
        },
      },
      {
        header: "Status",
        accessorKey: "status",
        cell: ({ row }) => <DocumentStatus status={row.original.status} />,
      },
      {
        header: "Owner",
        accessorKey: "owner",
        cell: ({ row }) => {
          const avatarFallbackText = row.original.ownerName
            ? extractInitials(row.original.ownerName)
            : row.original.ownerEmail.slice(0, 1).toUpperCase();

          return (
            <Tooltip delayDuration={200}>
              <TooltipTrigger>
                <Link href={`/admin/users/${row.original.ownerId}`}>
                  <Avatar className={classes.ownerAvatar}>
                    <AvatarFallback className={classes.ownerAvatarFallback}>
                      {avatarFallbackText}
                    </AvatarFallback>
                  </Avatar>
                </Link>
              </TooltipTrigger>

              <TooltipContent className={classes.ownerTooltip}>
                <Avatar className={classes.ownerAvatar}>
                  <AvatarFallback className={classes.ownerAvatarFallback}>
                    {avatarFallbackText}
                  </AvatarFallback>
                </Avatar>

                <Stack gap={0} c="dimmed" fz="sm">
                  <span>{row.original.ownerName}</span>
                  <span>{row.original.ownerEmail}</span>
                </Stack>
              </TooltipContent>
            </Tooltip>
          );
        },
      },
      {
        header: "Last updated",
        accessorKey: "updatedAt",
        cell: ({ row }) => formatDate(row.original.updatedAt),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)["data"][number]>>;
  }, []);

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
        title="Manage documents"
        subtitle="Search and manage all documents"
      />

      <Box mt="md">
        <div>
          <Input
            type="search"
            placeholder="Search by document title, recipient:123, team:123 or user:123"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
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
              {(table) => (
                <DataTablePagination additionalInformation="VisibleCount" table={table} />
              )}
            </DataTable>
          </Box>
        </div>
      </Box>
    </div>
  );
};
