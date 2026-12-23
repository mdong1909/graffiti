import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { RecipientStack } from "@graffiti/ui/people/RecipientStack";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { SelectionBar } from "@graffiti/ui/tables/SelectionBar";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { ActionIcon, Anchor, Box, Button, Group, Stack, Tooltip } from "@mantine/core";
import {
  DownloadSimpleIcon,
  MagnifyingGlassIcon,
  TrashIcon,
  UploadSimpleIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { AppFilters } from "./app-filters";
import type { SketchDocument } from "./documents";
import { getStatusBadge } from "./statuses";
import { useDocumentsFilter } from "./use-documents-filter";

/** The app's documents list. A row opens the contract, which has no copy here. */
export const DocumentsPage = () => {
  const filter = useDocumentsFilter();
  const pages = useTablePages(filter.found.length);
  const [sort, setSort] = useState<TableSort>({ key: "createdAt", isDescending: true });
  const [selectedIds, setSelectedIds] = useState<ReadonlyArray<string>>([]);

  const rows = sortRows(filter.found, getSortValue(sort.key), sort.isDescending).slice(
    (pages.page - 1) * pages.perPage,
    pages.page * pages.perPage,
  );

  return (
    <Box w="100%" maw={1280} mx="auto" px={{ base: "md", sm: "xl" }} py="xl">
      <Stack gap="lg">
        <Group align="flex-start" gap={14}>
          <AppFilters filter={filter} />
          <Tooltip label="Upload Document">
            <ActionIcon variant="filled" color="accent" size={36} aria-label="Upload Document">
              <UploadSimpleIcon size={18} />
            </ActionIcon>
          </Tooltip>
        </Group>

        <DataTable
          label="Documents"
          columns={COLUMNS}
          rows={rows}
          getName={({ title }) => title}
          isLinked
          sort={sort}
          onSortChange={setSort}
          selectedIds={selectedIds}
          onSelectedChange={setSelectedIds}
          footer={
            <>
              {rows.length === 0 && (
                <EmptyNote icon={MagnifyingGlassIcon}>No results found</EmptyNote>
              )}
              <SelectionBar count={selectedIds.length} onClear={() => setSelectedIds([])}>
                <Button
                  size="compact-sm"
                  variant="default"
                  leftSection={<DownloadSimpleIcon size={14} />}
                >
                  Download
                </Button>
                <Button size="compact-sm" variant="default" leftSection={<XCircleIcon size={14} />}>
                  Cancel
                </Button>
                <Button
                  size="compact-sm"
                  variant="default"
                  c="red"
                  leftSection={<TrashIcon size={14} />}
                >
                  Delete
                </Button>
              </SelectionBar>
              {rows.length > 0 && <TablePages {...pages} />}
            </>
          }
        />
      </Stack>
    </Box>
  );
};

const getSortValue = (key: string) => (document: SketchDocument) => {
  if (key === "createdAt") {
    return document.createdAt;
  }

  if (key === "recipients") {
    return document.recipients[0]?.name ?? "";
  }

  if (key === "status") {
    return document.status;
  }

  return key === "sender" ? document.sender : document.title;
};

const COLUMNS: ReadonlyArray<TableColumn<SketchDocument>> = [
  {
    key: "title",
    label: "Title",
    isSortable: true,
    minWidth: 200,
    render: ({ title }) => (
      <Anchor
        href="#contract"
        c="inherit"
        display="block"
        size="sm"
        fw={500}
        truncate
        title={title}
      >
        {title}
      </Anchor>
    ),
  },
  {
    key: "status",
    label: "Status",
    isSortable: true,
    width: 110,
    render: (document) => {
      const { label, tone } = getStatusBadge(document);

      return (
        <Badge tone={tone} size="xs">
          {label}
        </Badge>
      );
    },
  },
  {
    key: "recipients",
    label: "Recipients",
    isSortable: true,
    width: 160,
    render: ({ status, recipients }) => (
      <RecipientStack
        recipients={recipients}
        getSigningLink={
          status === "PENDING" ? ({ id }) => `https://example.com/sign/${id}` : undefined
        }
      />
    ),
  },
  {
    key: "sender",
    label: "Sender",
    isSortable: true,
    width: 170,
    render: ({ sender }) => <span title={sender}>{sender}</span>,
  },
  {
    key: "createdAt",
    label: "Created",
    isSortable: true,
    width: 120,
    render: ({ createdAt }) => formatDate(createdAt),
  },
];
