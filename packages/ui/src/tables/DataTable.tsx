import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { toggleSort } from "@graffiti/shared/table/rows.ts";
import { Checkbox, Table, UnstyledButton } from "@mantine/core";
import { ArrowUpIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { TableFrame } from "./TableFrame.tsx";

import classes from "./DataTable.module.css";
import table from "./TableFrame.module.css";

export type TableColumn<Row> = {
  key: string;
  label: string;
  render: (row: Row) => ReactNode;
  /** Lines up on the right, digit under digit. */
  isNumber?: boolean;
  /** Its heading sorts the table by it. */
  isSortable?: boolean;
  /** The narrowest it gets, in px, for a cell that would be cut short. */
  minWidth?: number;
};

type DataTableProps<Row extends { id: string }> = {
  /** What it lists, "Contracts". */
  label: string;
  /** The first names the row, and stays put while a phone scrolls the rest. */
  columns: ReadonlyArray<TableColumn<Row>>;
  /** Already sorted, and only the page shown. */
  rows: ReadonlyArray<Row>;
  sort?: TableSort;
  onSortChange?: (sort: TableSort) => void;
  /** The picked rows, on other pages too. With `onSelectedChange`, each row gets a checkbox. */
  selectedIds?: ReadonlyArray<string>;
  onSelectedChange?: (ids: ReadonlyArray<string>) => void;
  /** What a row is called, for its checkbox. */
  getName?: (row: Row) => string;
  /** The row whose `RowDetails` are open. */
  openId?: string | null;
  onOpen?: (id: string) => void;
  footer?: ReactNode;
};

/** A list to compare and act on: sort by a heading, pick rows, or open one. The caller sorts and pages the rows. */
export const DataTable = <Row extends { id: string }>({
  label,
  columns,
  rows,
  sort,
  onSortChange,
  selectedIds = [],
  onSelectedChange,
  getName = (row) => row.id,
  openId = null,
  onOpen,
  footer,
}: DataTableProps<Row>) => {
  const shownIds = rows.map((row) => row.id);
  const selectedCount = shownIds.filter((id) => selectedIds.includes(id)).length;
  const isAllSelected = rows.length > 0 && selectedCount === rows.length;

  const onToggleAll = () => {
    const others = selectedIds.filter((id) => !shownIds.includes(id));

    onSelectedChange?.(isAllSelected ? others : [...others, ...shownIds]);
  };

  const onToggle = (id: string) =>
    onSelectedChange?.(
      selectedIds.includes(id) ? selectedIds.filter((each) => each !== id) : [...selectedIds, id],
    );

  return (
    <TableFrame label={label} hasHover footer={footer}>
      <Table.Thead>
        <Table.Tr>
          {onSelectedChange && (
            <Table.Th w={44}>
              <Checkbox
                size="xs"
                aria-label="Select every row shown"
                checked={isAllSelected}
                indeterminate={selectedCount > 0 && !isAllSelected}
                onChange={onToggleAll}
              />
            </Table.Th>
          )}
          {columns.map((column, index) => (
            <ColumnHeading
              key={column.key}
              column={column}
              isPinned={index === 0}
              sort={sort}
              onSortChange={onSortChange}
            />
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => {
          const isOpen = row.id === openId;

          return (
            <Table.Tr
              key={row.id}
              className={onOpen ? `${table.row} ${classes.openRow}` : table.row}
              data-selected={isOpen || selectedIds.includes(row.id) || undefined}
              onClick={() => onOpen?.(row.id)}
            >
              {onSelectedChange && (
                <Table.Td onClick={(event) => event.stopPropagation()}>
                  <Checkbox
                    size="xs"
                    aria-label={`Select ${getName(row)}`}
                    checked={selectedIds.includes(row.id)}
                    onChange={() => onToggle(row.id)}
                  />
                </Table.Td>
              )}
              {columns.map((column, index) => (
                <Table.Td key={column.key} className={getCellClass(column, index === 0)}>
                  {index === 0 && onOpen ? (
                    <UnstyledButton className={classes.open} aria-expanded={isOpen}>
                      {column.render(row)}
                    </UnstyledButton>
                  ) : (
                    column.render(row)
                  )}
                </Table.Td>
              ))}
            </Table.Tr>
          );
        })}
      </Table.Tbody>
    </TableFrame>
  );
};

type ColumnHeadingProps<Row> = {
  column: TableColumn<Row>;
  isPinned: boolean;
  sort: TableSort | undefined;
  onSortChange: ((sort: TableSort) => void) | undefined;
};

const ColumnHeading = <Row,>({ column, isPinned, sort, onSortChange }: ColumnHeadingProps<Row>) => {
  const className = getCellClass(column, isPinned);

  if (!column.isSortable || !sort || !onSortChange) {
    return (
      <Table.Th className={className} miw={column.minWidth}>
        {column.label}
      </Table.Th>
    );
  }

  const isActive = sort.key === column.key;
  const direction = sort.isDescending ? "descending" : "ascending";

  return (
    <Table.Th className={className} miw={column.minWidth} aria-sort={isActive ? direction : "none"}>
      <UnstyledButton
        className={classes.sort}
        data-active={isActive || undefined}
        data-direction={isActive && sort.isDescending ? "desc" : "asc"}
        onClick={() => onSortChange(toggleSort(sort, column.key))}
      >
        {column.label}
        <ArrowUpIcon size={12} weight="bold" />
      </UnstyledButton>
    </Table.Th>
  );
};

const getCellClass = <Row,>({ isNumber }: TableColumn<Row>, isPinned: boolean) => {
  if (isPinned) {
    return table.pinned;
  }

  return isNumber ? table.number : undefined;
};
