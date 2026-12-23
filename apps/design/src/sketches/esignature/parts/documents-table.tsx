import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { Badge } from "@graffiti/ui/Badge";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { Box, Text } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { DOCUMENTS } from "./documents";
import type { SketchDocument } from "./documents";

type DocumentsTableProps = {
  renderActions: (document: SketchDocument) => ReactNode;
};

/** The eSignature list, the same in every sketch but for the end of each row. */
export const DocumentsTable = ({ renderActions }: DocumentsTableProps) => {
  const [sort, setSort] = useState<TableSort>({ key: "created", isDescending: true });
  const [selectedIds, setSelectedIds] = useState<ReadonlyArray<string>>([]);

  const columns: ReadonlyArray<TableColumn<SketchDocument>> = [
    ...COLUMNS,
    { key: "actions", label: "Actions", isNumber: true, render: renderActions },
  ];

  return (
    <Box p={{ base: "md", sm: "xl" }}>
      <DataTable
        label="Documents"
        columns={columns}
        rows={sortRows(DOCUMENTS, getSortValue(sort.key), sort.isDescending)}
        getName={(document) => document.title}
        sort={sort}
        onSortChange={setSort}
        selectedIds={selectedIds}
        onSelectedChange={setSelectedIds}
      />
    </Box>
  );
};

const getSortValue = (key: string) => (document: SketchDocument) => {
  if (key === "created") {
    return new Date(document.created);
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
    render: ({ title }) => (
      <Text size="sm" fw={500}>
        {title}
      </Text>
    ),
  },
  {
    key: "status",
    label: "Status",
    isSortable: true,
    minWidth: 120,
    render: ({ status, tone }) => (
      <Badge tone={tone} size="xs">
        {status}
      </Badge>
    ),
  },
  { key: "sender", label: "Sender", isSortable: true, render: ({ sender }) => sender },
  {
    key: "created",
    label: "Created",
    isSortable: true,
    minWidth: 120,
    render: ({ created }) => created,
  },
];
