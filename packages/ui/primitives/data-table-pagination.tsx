import { Group, Pagination, Select, Text } from "@mantine/core";
import type { Table } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { match } from "ts-pattern";

interface DataTablePaginationProps<TData> {
  table: Table<TData>;

  /**
   * The type of information to show on the left hand side of the pagination.
   *
   * Defaults to 'VisibleCount'.
   */
  additionalInformation?: "SelectedCount" | "VisibleCount" | "None";
}

export function DataTablePagination<TData>({
  table,
  additionalInformation = "VisibleCount",
}: DataTablePaginationProps<TData>) {
  // TanStack keeps one mutable `table` across renders, so memoizing on it would show an old count and page.
  "use no memo";

  const { pageIndex, pageSize } = table.getState().pagination;

  return (
    <PagePagination
      information={match(additionalInformation)
        .with("SelectedCount", () => (
          <span>
            {table.getFilteredSelectedRowModel().rows.length} of{" "}
            {table.getFilteredRowModel().rows.length}{" "}
            {table.getFilteredRowModel().rows.length === 1 ? "row" : "rows"} selected.
          </span>
        ))
        .with("VisibleCount", () => (
          <VisibleCount count={table.getFilteredRowModel().rows.length} />
        ))
        .with("None", () => null)
        .exhaustive()}
      currentPage={pageIndex + 1}
      perPage={pageSize}
      totalPages={table.getPageCount()}
      onPageChange={(page) => table.setPageIndex(page - 1)}
      onPerPageChange={(perPage) => table.setPageSize(perPage)}
    />
  );
}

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
    // Stays on the page holding the first row shown, as the table's own page size change does.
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
