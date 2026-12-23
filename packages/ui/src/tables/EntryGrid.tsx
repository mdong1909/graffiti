import type { EntryLine } from "@graffiti/shared/table/entry-lines.ts";
import { createLine, isBadAmount, pasteCells } from "@graffiti/shared/table/entry-lines.ts";
import { ActionIcon, Button, Group, Table, Text } from "@mantine/core";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import type { ClipboardEvent, KeyboardEvent, ReactNode } from "react";

import type { SaveState } from "./SaveNote.tsx";
import { SaveNote } from "./SaveNote.tsx";
import { TableBar } from "./TableBar.tsx";
import { TableFrame } from "./TableFrame.tsx";

import classes from "./EntryGrid.module.css";
import table from "./TableFrame.module.css";

export type EntryColumn = {
  key: string;
  label: string;
  placeholder?: string;
  /** Lines up on the right, and marks what isn't a number. */
  isNumber?: boolean;
};

type EntryGridProps = {
  label: string;
  columns: ReadonlyArray<EntryColumn>;
  lines: ReadonlyArray<EntryLine>;
  /** After each key, and once for a paste. Save from here, without the cells that aren't numbers (`isBadAmount`). */
  onChange: (lines: ReadonlyArray<EntryLine>) => void;
  /** What each line comes to, in a last column that isn't typed in. */
  result?: {
    label: string;
    render: (line: EntryLine) => ReactNode;
  };
  /** What all the lines come to, at the end of the bottom bar. */
  totals?: ReactNode;
  saveState: SaveState;
};

/**
 * Cells to type in like a spreadsheet: the up and down arrows and Enter move between lines, and rows copied
 * from a spreadsheet paste into as many cells as they fill.
 */
export const EntryGrid = ({
  label,
  columns,
  lines,
  onChange,
  result,
  totals,
  saveState,
}: EntryGridProps) => {
  const body = useRef<HTMLTableSectionElement>(null);

  const badCount = lines.flatMap((line) =>
    columns.filter((column) => column.isNumber && isBadAmount(line.cells[column.key])),
  ).length;

  const onKeyDown = (event: KeyboardEvent, row: number, column: number) => {
    const step = { ArrowUp: -1, ArrowDown: 1, Enter: 1 }[event.key];

    // Enter also picks a word from a Chinese or Japanese keyboard.
    if (step === undefined || event.nativeEvent.isComposing) {
      return;
    }

    const cell = body.current?.querySelector<HTMLInputElement>(
      `[data-cell="${row + step}:${column}"]`,
    );

    event.preventDefault();
    cell?.focus();
    cell?.select();
  };

  const onPaste = (event: ClipboardEvent, row: number, column: number) => {
    const text = event.clipboardData.getData("text/plain");

    // One value pastes into the cell as usual, with or without the new line a spreadsheet ends on.
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ""))) {
      return;
    }

    event.preventDefault();
    onChange(
      pasteCells(
        lines,
        columns.map((each) => each.key),
        text,
        row,
        column,
      ),
    );
  };

  const onCellChange = (id: number, key: string, value: string) =>
    onChange(
      lines.map((line) =>
        line.id === id ? { ...line, cells: { ...line.cells, [key]: value } } : line,
      ),
    );

  return (
    <TableFrame
      label={label}
      minWidth={680}
      footer={
        <TableBar>
          <Group gap="md">
            <Button
              size="compact-sm"
              variant="subtle"
              leftSection={<PlusIcon size={14} />}
              onClick={() => onChange([...lines, createLine(lines)])}
            >
              Add line
            </Button>
            <SaveNote state={saveState} />
          </Group>
          <Group gap="lg">
            {badCount > 0 && (
              <Text size="sm" c="var(--mantine-color-error)" role="status">
                {badCount === 1
                  ? "1 cell isn’t a number, so it’s not saved"
                  : `${badCount} cells aren’t numbers, so they’re not saved`}
              </Text>
            )}
            {totals}
          </Group>
        </TableBar>
      }
    >
      <Table.Thead>
        <Table.Tr>
          {columns.map((column) => (
            <Table.Th key={column.key} className={column.isNumber ? table.number : undefined}>
              {column.label}
            </Table.Th>
          ))}
          {result && <Table.Th className={table.number}>{result.label}</Table.Th>}
          <Table.Th w={44} aria-label="Remove" />
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody ref={body}>
        {lines.map((line, row) => (
          <Table.Tr key={line.id}>
            {columns.map(({ key, label: name, placeholder, isNumber = false }, column) => {
              const isBad = isNumber && isBadAmount(line.cells[key]);

              return (
                <Table.Td
                  key={key}
                  className={classes.cell}
                  w={isNumber ? 130 : undefined}
                  data-invalid={isBad || undefined}
                >
                  <input
                    className={classes.input}
                    data-cell={`${row}:${column}`}
                    data-number={isNumber || undefined}
                    inputMode={isNumber ? "decimal" : undefined}
                    aria-label={`${name}, line ${row + 1}`}
                    aria-invalid={isBad}
                    placeholder={placeholder}
                    value={line.cells[key] ?? ""}
                    onKeyDown={(event) => onKeyDown(event, row, column)}
                    onPaste={(event) => onPaste(event, row, column)}
                    onChange={(event) => onCellChange(line.id, key, event.currentTarget.value)}
                  />
                </Table.Td>
              );
            })}
            {result && <Table.Td className={table.number}>{result.render(line)}</Table.Td>}
            <Table.Td>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={`Remove line ${row + 1}`}
                onClick={() => onChange(lines.filter((each) => each.id !== line.id))}
              >
                <TrashIcon size={16} />
              </ActionIcon>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </TableFrame>
  );
};
