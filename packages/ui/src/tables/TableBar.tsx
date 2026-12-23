import type { ReactNode } from "react";

import classes from "./TableBar.module.css";

type TableBarProps = {
  /** Tinted like the picked rows it's about. */
  isSelecting?: boolean;
  /** One thing at each end. */
  children: ReactNode;
};

/** A line along the bottom of a table: its total, or a note and a button. */
export const TableBar = ({ isSelecting = false, children }: TableBarProps) => (
  <div className={classes.bar} data-selecting={isSelecting || undefined}>
    {children}
  </div>
);
