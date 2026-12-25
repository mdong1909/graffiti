import type { ReactElement, ReactNode } from "react";

import { paintCss } from "../paint.ts";
import type { ChartToken } from "../paint.ts";

import classes from "./ChartRowName.module.css";

/**
 * The box a matrix's row names itself in, beside its cells: its label and what it counts on one
 * line, washed in `lit` while the row is hovered or selected, with a gap before the cells.
 */
export function ChartRowName({
  lit,
  gap,
  padding,
  children,
}: {
  lit?: Extract<ChartToken, "hover" | "selection"> | undefined;
  /** Pixels between its parts, 8 by default. */
  gap?: number | undefined;
  /** Its padding along the row, 6 pixels each side by default: more at the start to indent it. */
  padding?: string | undefined;
  children: ReactNode;
}): ReactElement {
  return (
    <div
      className={classes.name}
      style={{ gap, paddingInline: padding, background: lit && paintCss(lit) }}
    >
      {children}
    </div>
  );
}
