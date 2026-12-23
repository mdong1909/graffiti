import { Table, UnstyledButton } from "@mantine/core";
import { CaretRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { CountBadge } from "../CountBadge.tsx";
import type { TableColumn } from "./DataTable.tsx";
import { TableFrame } from "./TableFrame.tsx";

import classes from "./GroupedTable.module.css";
import table from "./TableFrame.module.css";

export type TableGroup<Row> = {
  /** What its rows share, "Ending soon". Each is used once. */
  name: string;
  rows: ReadonlyArray<Row>;
  /** What they add up to, under the last column. */
  total?: ReactNode;
};

type GroupedTableProps<Row extends { id: string }> = {
  label: string;
  /** As a `DataTable` takes them. Headings don't sort, since rows stay in their groups. */
  columns: ReadonlyArray<TableColumn<Row>>;
  groups: ReadonlyArray<TableGroup<Row>>;
  footer?: ReactNode;
};

/** Rows folded under what they share, each group with its count and total. Groups start open. */
export const GroupedTable = <Row extends { id: string }>({
  label,
  columns,
  groups,
  footer,
}: GroupedTableProps<Row>) => {
  const [closed, setClosed] = useState<ReadonlyArray<string>>([]);

  const onToggle = (name: string) =>
    setClosed(closed.includes(name) ? closed.filter((each) => each !== name) : [...closed, name]);

  const getClass = ({ isNumber }: TableColumn<Row>, index: number) => {
    if (index === 0) {
      return table.pinned;
    }

    return isNumber ? table.number : undefined;
  };

  return (
    <TableFrame label={label} footer={footer}>
      <Table.Thead>
        <Table.Tr>
          {columns.map((column, index) => (
            <Table.Th key={column.key} className={getClass(column, index)} miw={column.minWidth}>
              {column.label}
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      {groups.map(({ name, rows, total }) => {
        const isOpen = !closed.includes(name);

        return (
          <Table.Tbody key={name}>
            <Table.Tr className={classes.head}>
              <Table.Th colSpan={columns.length} scope="rowgroup">
                <UnstyledButton
                  className={classes.toggle}
                  aria-expanded={isOpen}
                  onClick={() => onToggle(name)}
                >
                  <span className={classes.name}>
                    <CaretRightIcon size={12} weight="bold" />
                    {name}
                    <CountBadge count={rows.length} />
                  </span>
                  <span className={classes.total}>{total}</span>
                </UnstyledButton>
              </Table.Th>
            </Table.Tr>
            {isOpen &&
              rows.map((row) => (
                <Table.Tr key={row.id} className={table.row}>
                  {columns.map((column, index) => (
                    <Table.Td key={column.key} className={getClass(column, index)}>
                      {column.render(row)}
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))}
          </Table.Tbody>
        );
      })}
    </TableFrame>
  );
};
