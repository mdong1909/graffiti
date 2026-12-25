import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { toggleSort } from "@graffiti/shared/table/rows.ts";
import { Checkbox, Table, UnstyledButton } from "@mantine/core";
import { ArrowUpIcon } from "@phosphor-icons/react";
import type { MouseEvent, ReactNode } from "react";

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
  /**
   * Its width in px, whatever its cells hold: what doesn't fit is cut with an ellipsis. Once one column has
   * it, the table's widths are fixed, so set it on all but the one that takes the rest, and give that one a
   * `minWidth`.
   */
  width?: number;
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
  /** A click on a row, except on a control in one of its cells. */
  onOpen?: (id: string) => void;
  /** The first column holds a link, and a click anywhere on the row follows it. */
  isLinked?: boolean;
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
  isLinked = false,
  footer,
}: DataTableProps<Row>) => {
  const isFixed = columns.some((column) => column.width !== undefined);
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
    <TableFrame
      label={label}
      hasHover
      isFixed={isFixed}
      minWidth={isFixed ? getFixedMinWidth(columns, onSelectedChange !== undefined) : undefined}
      footer={footer}
    >
      <Table.Thead>
        <Table.Tr>
          {onSelectedChange && (
            <Table.Th w={CHECKBOX_WIDTH}>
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
              className={onOpen || isLinked ? `${table.row} ${classes.openRow}` : table.row}
              data-selected={isOpen || selectedIds.includes(row.id) || undefined}
              onClick={(event) => {
                if (onOpen && !isOnOwnControl(event)) {
                  onOpen(row.id);
                }

                if (isLinked) {
                  followRowLink(event);
                }
              }}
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
                    <UnstyledButton className={classes.open} data-opens-row aria-expanded={isOpen}>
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
      <Table.Th className={className} w={column.width} miw={column.minWidth}>
        {column.label}
      </Table.Th>
    );
  }

  const isActive = sort.key === column.key;
  const direction = sort.isDescending ? "descending" : "ascending";

  return (
    <Table.Th
      className={className}
      w={column.width}
      miw={column.minWidth}
      aria-sort={isActive ? direction : "none"}
    >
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

/** Whether a click was for a control in one of the cells, or for its menu, which React also sends through the row. */
const isOnOwnControl = ({ target, currentTarget }: MouseEvent<HTMLTableRowElement>) => {
  if (!(target instanceof Element) || !currentTarget.contains(target)) {
    return true;
  }

  const control = target.closest("a, button, input, label");

  return control !== null && !control.hasAttribute("data-opens-row");
};

/** Clicks the row's own link, so a held Cmd or Ctrl still opens a new tab and the app's router still handles it. */
const followRowLink = (event: MouseEvent<HTMLTableRowElement>) => {
  const { target, currentTarget, ctrlKey, metaKey, shiftKey } = event;
  const isOnControl = target instanceof Element && target.closest("a, button, input, label");
  const isSelectingText = window.getSelection()?.type === "Range";

  if (isOnControl || isSelectingText) {
    return;
  }

  currentTarget.querySelector("a")?.dispatchEvent(
    new window.MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      ctrlKey,
      metaKey,
      shiftKey,
    }),
  );
};

/** Fixed columns ignore their cells' own minimum, so the table keeps it for them and scrolls below it. */
const getFixedMinWidth = <Row,>(columns: ReadonlyArray<TableColumn<Row>>, hasCheckbox: boolean) =>
  columns.reduce(
    (total, { width, minWidth = 0 }) => total + (width ?? minWidth),
    hasCheckbox ? CHECKBOX_WIDTH : 0,
  );

const CHECKBOX_WIDTH = 44;
