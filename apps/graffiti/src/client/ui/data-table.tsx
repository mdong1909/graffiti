import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { Anchor, Box, Table } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import type { ReactNode } from "react";

import classes from "./data-table.module.css";

export type DataTableRow<TData> = {
  original: TData;
  getIsSelected: () => boolean;
  toggleSelected: (isSelected: boolean) => void;
};

/** The page of rows a table shows, given to its header cells and to what it draws below itself. */
export type DataTablePage = {
  rowCount: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
  onPaginationChange: (page: number, perPage: number) => void;
  getIsAllRowsSelected: () => boolean;
  getIsSomeRowsSelected: () => boolean;
  toggleAllRowsSelected: (isSelected: boolean) => void;
};

type DataTableCell<TData> = (context: { row: DataTableRow<TData> }) => ReactNode;

export type DataTableColumnDef<TData> = {
  /** Names the column when neither `accessorKey` nor a text `header` does. */
  id?: string;
  header?: string | ((context: { table: DataTablePage }) => ReactNode);
  /** The cells' width in pixels. */
  size?: number;
} & (
  | { accessorKey?: string; cell: DataTableCell<TData> }
  /** Without a `cell`, the row's own value is shown. */
  | { accessorKey: keyof TData & string; cell?: undefined }
);

/** Which rows are selected, by row id. Rows on other pages stay in it. */
export type RowSelectionState = Record<string, boolean>;

const DEFAULT_COLUMN_SIZE = 150;

const NO_SELECTION: RowSelectionState = {};

const withSelected = (selection: RowSelectionState, ids: Array<string>, isSelected: boolean) => {
  const next = { ...selection };

  for (const id of ids) {
    if (isSelected) {
      next[id] = true;
    } else {
      delete next[id];
    }
  }

  return next;
};

const getColumnKey = <TData,>(column: DataTableColumnDef<TData>, index: number) =>
  column.id ??
  column.accessorKey ??
  (typeof column.header === "string" ? column.header : String(index));

const renderCell = <TData,>(column: DataTableColumnDef<TData>, row: DataTableRow<TData>) => {
  if (column.cell) {
    return column.cell({ row });
  }

  const value = row.original[column.accessorKey];

  return value === null || value === undefined ? null : String(value);
};

export type DataTableProps<TData> = {
  className?: string;
  columns: Array<DataTableColumnDef<TData>>;
  data: Array<TData>;
  onRowClick?: (row: TData) => void;
  rowClassName?: string;
  perPage?: number;
  currentPage?: number;
  totalPages?: number;
  onPaginationChange?: (_page: number, _perPage: number) => void;
  onClearFilters?: () => void;
  emptyState?: ReactNode;
  hasFilters?: boolean;
  children?: (table: DataTablePage) => ReactNode;
  skeleton?: {
    enable: boolean;
    rows: number;
    component?: ReactNode;
  };
  error?: {
    enable: boolean;
    component?: ReactNode;
  };
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  /** Identifies a row in `rowSelection`. Its place on the page otherwise. */
  getRowId?: (row: TData) => string;
};

export function DataTable<TData>({
  className,
  columns,
  data,
  error,
  perPage = 0,
  currentPage = 1,
  totalPages = 1,
  skeleton,
  hasFilters,
  onClearFilters,
  onPaginationChange,
  onRowClick,
  rowClassName,
  children,
  emptyState,
  rowSelection = NO_SELECTION,
  onRowSelectionChange,
  getRowId,
}: DataTableProps<TData>) {
  const rows = data.map((original, index) => {
    const id = getRowId ? getRowId(original) : String(index);

    return {
      id,
      original,
      getIsSelected: () => Boolean(rowSelection[id]),
      toggleSelected: (isSelected: boolean) =>
        onRowSelectionChange?.(withSelected(rowSelection, [id], isSelected)),
    };
  });

  const table: DataTablePage = {
    rowCount: rows.length,
    currentPage,
    perPage,
    totalPages,
    onPaginationChange: (page, nextPerPage) => onPaginationChange?.(page, nextPerPage),
    getIsAllRowsSelected: () => rows.length > 0 && rows.every((row) => row.getIsSelected()),
    getIsSomeRowsSelected: () => rows.some((row) => row.getIsSelected()),
    toggleAllRowsSelected: (isSelected) =>
      onRowSelectionChange?.(
        withSelected(
          rowSelection,
          rows.map((row) => row.id),
          isSelected,
        ),
      ),
  };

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
              <Table.Tr>
                {columns.map((column, index) => (
                  <Table.Th className={classes.head} key={getColumnKey(column, index)}>
                    {typeof column.header === "function" ? column.header({ table }) : column.header}
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.length > 0 ? (
                rows.map((row) => (
                  <Table.Tr
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    className={clsx(classes.row, rowClassName)}
                    onClick={() => onRowClick?.(row.original)}
                  >
                    {columns.map((column, index) => (
                      <Table.Td
                        className={classes.cell}
                        key={getColumnKey(column, index)}
                        style={{ width: `${column.size ?? DEFAULT_COLUMN_SIZE}px` }}
                      >
                        {renderCell(column, row)}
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
