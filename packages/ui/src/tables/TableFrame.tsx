import { Paper, Table } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./TableFrame.module.css";

type TableFrameProps = {
  /** What the table lists, for screen readers. */
  label: string;
  /** The narrowest it still reads, in px, before it scrolls sideways. */
  minWidth?: number;
  hasHover?: boolean;
  /** Columns keep the widths their headings set, and a cell cuts what doesn't fit. */
  isFixed?: boolean;
  /** Under the rows and never scrolled away: an `EmptyNote`, then `TableBar`s. */
  footer?: ReactNode;
  /** `Table.Thead` and `Table.Tbody`. */
  children: ReactNode;
};

/**
 * The card a table sits in, with a line between rows. A table wider than the screen scrolls inside it, and on
 * a phone it runs edge to edge. `DataTable` and the rest draw it; use it directly for a table none of them fit.
 */
export const TableFrame = ({
  label,
  minWidth,
  hasHover = false,
  isFixed = false,
  footer,
  children,
}: TableFrameProps) => (
  <Paper withBorder radius="lg" className={classes.frame}>
    <div className={classes.scroller}>
      <Table
        aria-label={label}
        className={classes.table}
        miw={minWidth}
        layout={isFixed ? "fixed" : undefined}
        data-fixed={isFixed || undefined}
        highlightOnHover={hasHover}
        verticalSpacing={8}
        horizontalSpacing={14}
      >
        {children}
      </Table>
    </div>
    {footer}
  </Paper>
);
