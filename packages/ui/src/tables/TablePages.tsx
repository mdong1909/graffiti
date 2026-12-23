import { Group, Pagination, Select, Text } from "@mantine/core";

import { TableBar } from "./TableBar.tsx";

const PAGE_SIZES = ["10", "20", "50"];

type TablePagesProps = {
  /** From 1. */
  page: number;
  perPage: number;
  /** Rows in the whole list. */
  total: number;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
};

/** How many rows a table shows at once and which page of them. The last thing in its footer. */
export const TablePages = ({
  page,
  perPage,
  total,
  onPageChange,
  onPerPageChange,
}: TablePagesProps) => {
  const first = Math.min((page - 1) * perPage + 1, total);
  const last = Math.min(page * perPage, total);

  return (
    <TableBar>
      <Group gap={8} wrap="nowrap">
        <Text size="sm" c="dimmed">
          Rows per page
        </Text>
        <Select
          size="xs"
          w={68}
          aria-label="Rows per page"
          allowDeselect={false}
          data={PAGE_SIZES}
          value={String(perPage)}
          onChange={(value) => value !== null && onPerPageChange(Number(value))}
        />
      </Group>

      <Group gap={10} wrap="nowrap">
        <Text size="sm" c="dimmed" aria-live="polite">
          {first}–{last} of {total}
        </Text>
        <Pagination.Root
          size="sm"
          total={Math.max(1, Math.ceil(total / perPage))}
          value={page}
          onChange={onPageChange}
        >
          <Group gap={4} wrap="nowrap">
            <Pagination.Previous aria-label="Previous page" />
            <Group gap={4} wrap="nowrap" visibleFrom="sm">
              <Pagination.Items />
            </Group>
            <Pagination.Next aria-label="Next page" />
          </Group>
        </Pagination.Root>
      </Group>
    </TableBar>
  );
};
