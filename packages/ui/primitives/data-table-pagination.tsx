import { Group, Pagination, Select, Text } from '@mantine/core';
import type { Table } from '@tanstack/react-table';
import { match } from 'ts-pattern';

interface DataTablePaginationProps<TData> {
  table: Table<TData>;

  /**
   * The type of information to show on the left hand side of the pagination.
   *
   * Defaults to 'VisibleCount'.
   */
  additionalInformation?: 'SelectedCount' | 'VisibleCount' | 'None';
}

export function DataTablePagination<TData>({
  table,
  additionalInformation = 'VisibleCount',
}: DataTablePaginationProps<TData>) {
  const { pageIndex, pageSize } = table.getState().pagination;
  const pageCount = table.getPageCount() || 1;

  return (
    <Group justify="space-between" gap="md" px="xs" wrap="wrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
      <Text size="sm" c="dimmed" style={{ flex: 1 }}>
        {match(additionalInformation)
          .with('SelectedCount', () => (
            <span>
              {table.getFilteredSelectedRowModel().rows.length} of {table.getFilteredRowModel().rows.length}{' '}
              {table.getFilteredRowModel().rows.length === 1 ? 'row' : 'rows'} selected.
            </span>
          ))
          .with('VisibleCount', () => {
            const visibleRows = table.getFilteredRowModel().rows.length;

            return (
              <span data-testid="data-table-count">
                {visibleRows === 1 ? 'Showing 1 result.' : `Showing ${visibleRows} results.`}
              </span>
            );
          })
          .with('None', () => null)
          .exhaustive()}
      </Text>

      <Group gap="xs" wrap="nowrap">
        <Text size="sm" fw={500} style={{ whiteSpace: 'nowrap' }}>
          Rows per page
        </Text>

        <Select
          size="xs"
          w={76}
          aria-label="Rows per page"
          allowDeselect={false}
          comboboxProps={{ position: 'top' }}
          data={PAGE_SIZES}
          value={`${pageSize}`}
          onChange={(value) => {
            if (value !== null) {
              table.setPageSize(Number(value));
            }
          }}
        />
      </Group>

      <Group gap="lg" wrap="wrap">
        <Text size="sm" fw={500}>
          Page {pageIndex + 1} of {pageCount}
        </Text>

        <Pagination.Root
          size="sm"
          total={pageCount}
          value={pageIndex + 1}
          onChange={(page) => table.setPageIndex(page - 1)}
        >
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
}

const PAGE_SIZES = ['10', '20', '30', '40', '50'];
