import { Group, Pagination, Select, Text } from "@mantine/core";
import type { ReactNode } from "react";

import type { DataTablePage } from "./data-table";

export const DataTablePagination = ({ table }: { table: DataTablePage }) => (
  <ListPagination
    visibleCount={table.rowCount}
    currentPage={table.currentPage}
    perPage={table.perPage}
    totalPages={table.totalPages}
    onPaginationChange={table.onPaginationChange}
  />
);

type ListPaginationProps = {
  /** How many rows the page shows. */
  visibleCount: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
  onPaginationChange: (page: number, perPage: number) => void;
};

/** `DataTablePagination` for a list that isn't a table, such as a `RowList`. */
export const ListPagination = ({
  visibleCount,
  currentPage,
  perPage,
  totalPages,
  onPaginationChange,
}: ListPaginationProps) => (
  <PagePagination
    information={<VisibleCount count={visibleCount} />}
    currentPage={currentPage}
    perPage={perPage}
    totalPages={totalPages}
    onPageChange={(page) => onPaginationChange(page, perPage)}
    // Stays on the page holding the first row shown.
    onPerPageChange={(nextPerPage) =>
      onPaginationChange(Math.floor(((currentPage - 1) * perPage) / nextPerPage) + 1, nextPerPage)
    }
  />
);

const VisibleCount = ({ count }: { count: number }) => (
  <span data-testid="data-table-count">
    {count === 1 ? "Showing 1 result." : `Showing ${count} results.`}
  </span>
);

type PagePaginationProps = {
  information: ReactNode;
  currentPage: number;
  perPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
};

const PagePagination = ({
  information,
  currentPage,
  perPage,
  totalPages,
  onPageChange,
  onPerPageChange,
}: PagePaginationProps) => {
  const pageCount = totalPages || 1;

  return (
    <Group
      justify="space-between"
      gap="md"
      px="xs"
      wrap="wrap"
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      <Text size="sm" c="dimmed" style={{ flex: 1 }}>
        {information}
      </Text>

      <Group gap="xs" wrap="nowrap">
        <Text size="sm" fw={500} style={{ whiteSpace: "nowrap" }}>
          Rows per page
        </Text>

        <Select
          size="xs"
          w={76}
          aria-label="Rows per page"
          allowDeselect={false}
          comboboxProps={{ position: "top" }}
          data={PAGE_SIZES}
          value={`${perPage}`}
          onChange={(value) => {
            if (value !== null) {
              onPerPageChange(Number(value));
            }
          }}
        />
      </Group>

      <Group gap="lg" wrap="wrap">
        <Text size="sm" fw={500}>
          Page {currentPage} of {pageCount}
        </Text>

        <Pagination.Root size="sm" total={pageCount} value={currentPage} onChange={onPageChange}>
          <Group gap="xs" wrap="nowrap">
            <Pagination.First aria-label="Go to first page" visibleFrom="lg" />
            <Pagination.Previous aria-label="Go to previous page" />
            <Pagination.Next aria-label="Go to next page" />
            <Pagination.Last aria-label="Go to last page" visibleFrom="lg" />
          </Group>
        </Pagination.Root>
      </Group>
    </Group>
  );
};

const PAGE_SIZES = ["10", "20", "30", "40", "50"];
