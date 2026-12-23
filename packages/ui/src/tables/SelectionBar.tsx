import { CloseButton, Group, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { TableBar } from "./TableBar.tsx";

type SelectionBarProps = {
  count: number;
  /** What the picked rows add up to, "$82,800 a year". */
  note?: ReactNode;
  onClear: () => void;
  /** What can be done with them: default `Button`s at size `compact-sm`. */
  children: ReactNode;
};

/** The rows picked in a `DataTable` and what can be done with them. Draws nothing while none are. */
export const SelectionBar = ({ count, note, onClear, children }: SelectionBarProps) =>
  count > 0 && (
    <TableBar isSelecting>
      <Group gap={6}>
        <CloseButton size="sm" aria-label="Clear selection" onClick={onClear} />
        <span aria-live="polite">{count} selected</span>
        <Text span inherit c="dimmed">
          {note}
        </Text>
      </Group>
      <Group gap={6} role="group" aria-label="Actions for the selected rows">
        {children}
      </Group>
    </TableBar>
  );
