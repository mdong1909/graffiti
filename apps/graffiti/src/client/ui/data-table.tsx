import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { Anchor, Box, Table } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import type {
  ColumnDef,
  PaginationState,
  RowSelectionState,
  Table as TableInstance,
  Updater,
  VisibilityState,
} from "@tanstack/react-table";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { clsx } from "clsx";
import type React from "react";
import { useMemo } from "react";

import classes from "./data-table.module.css";

type DataTableChildren<TData> = (_table: TableInstance<TData>) => React.ReactNode;

export type { ColumnDef as DataTableColumnDef, RowSelectionState } from "@tanstack/react-table";

export type DataTableProps<TData, TValue> = {
  className?: string;
  columns: Array<ColumnDef<TData, TValue>>;
  columnVisibility?: VisibilityState;
  data: Array<TData>;
  onRowClick?: (row: TData) => void;
  rowClassName?: string;
  perPage?: number;
  currentPage?: number;
  totalPages?: number;
  onPaginationChange?: (_page: number, _perPage: number) => void;
  onClearFilters?: () => void;
  emptyState?: React.ReactNode;
  hasFilters?: boolean;
  children?: DataTableChildren<TData>;
  skeleton?: {
    enable: boolean;
    rows: number;
    component?: React.ReactNode;
  };
  error?: {
    enable: boolean;
    component?: React.ReactNode;
  };
  enableRowSelection?: boolean;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  getRowId?: (row: TData) => string;
};

export function DataTable<TData, TValue>({
  className,
  columns,
  columnVisibility,
  data,
  error,
  perPage,
  currentPage,
  totalPages,
  skeleton,
  hasFilters,
  onClearFilters,
  onPaginationChange,
  onRowClick,
  rowClassName,
  children,
  emptyState,
  enableRowSelection,
  rowSelection,
  onRowSelectionChange,
  getRowId,
}: DataTableProps<TData, TValue>) {
  const pagination = useMemo<PaginationState>(() => {
    if (currentPage !== undefined && perPage !== undefined) {
      return {
        pageIndex: currentPage - 1,
        pageSize: perPage,
      };
    }

    return {
      pageIndex: 0,
      pageSize: 0,
    };
  }, [currentPage, perPage]);

  const manualPagination = Boolean(currentPage !== undefined && totalPages !== undefined);

  const onTablePaginationChange = (updater: Updater<PaginationState>) => {
    if (typeof updater === "function") {
      const newState = updater(pagination);

      onPaginationChange?.(newState.pageIndex + 1, newState.pageSize);
    } else {
      onPaginationChange?.(updater.pageIndex + 1, updater.pageSize);
    }
  };

  const onTableRowSelectionChange = (updater: Updater<RowSelectionState>) => {
    if (onRowSelectionChange) {
      const newSelection = typeof updater === "function" ? updater(rowSelection ?? {}) : updater;
      onRowSelectionChange(newSelection);
    }
  };

  // oxlint-disable-next-line react/incompatible-library -- TanStack Table returns a mutable instance whose methods the compiler cannot memoize, so it skips this component.
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    state: {
      pagination: manualPagination ? pagination : undefined,
      columnVisibility,
      rowSelection: rowSelection ?? {},
    },
    manualPagination,
    pageCount: totalPages,
    onPaginationChange: onTablePaginationChange,
    enableRowSelection,
    onRowSelectionChange: onTableRowSelectionChange,
    getRowId,
  });

  return (
    <>
      <div className={clsx(classes.frame, className)}>
        <div className={classes.scroller}>
          <Table
            highlightOnHover
            verticalSpacing="sm"
            horizontalSpacing="md"
            className={classes.table}
          >
            <Table.Thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <Table.Tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    return (
                      <Table.Th className={classes.head} key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </Table.Th>
                    );
                  })}
                </Table.Tr>
              ))}
            </Table.Thead>
            <Table.Tbody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <Table.Tr
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    className={clsx(classes.row, rowClassName)}
                    onClick={() => onRowClick?.(row.original)}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <Table.Td
                        className={classes.cell}
                        key={cell.id}
                        style={{
                          width: `${cell.column.getSize()}px`,
                        }}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </Table.Td>
                    ))}
                  </Table.Tr>
                ))
              ) : error?.enable ? (
                <Table.Tr>
                  {error.component ?? (
                    <Table.Td colSpan={columns.length} className={classes.message}>
                      Something went wrong.
                    </Table.Td>
                  )}
                </Table.Tr>
              ) : skeleton?.enable ? (
                Array.from({ length: skeleton.rows }).map((_, i) => (
                  <Table.Tr key={`skeleton-row-${i}`}>
                    {skeleton.component ?? (
                      <Table.Td colSpan={columns.length}>
                        <SkeletonLine />
                      </Table.Td>
                    )}
                  </Table.Tr>
                ))
              ) : (
                <Table.Tr>
                  <Table.Td colSpan={columns.length} className={classes.empty}>
                    {emptyState ?? (
                      <EmptyNote
                        icon={MagnifyingGlassIcon}
                        action={
                          hasFilters &&
                          onClearFilters !== undefined && (
                            <Anchor
                              component="button"
                              type="button"
                              size="sm"
                              onClick={() => onClearFilters()}
                            >
                              Clear filters
                            </Anchor>
                          )
                        }
                      >
                        No results found
                      </EmptyNote>
                    )}
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </div>
      </div>

      {children && (
        <Box mt="xl" w="100%">
          {children(table)}
        </Box>
      )}
    </>
  );
}
