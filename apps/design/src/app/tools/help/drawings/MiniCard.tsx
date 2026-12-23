import type { ReactNode } from "react";

import classes from "./drawings.module.css";

/**
 * A homepage panel drawn small: its title, an optional mark at the end, and `lines` rows of
 * content too small to read. `selected` rings it, as Customize homepage does the panel in hand.
 */
export function MiniCard({
  title,
  lines,
  mark,
  selected = false,
}: {
  title: string;
  lines: number;
  mark?: ReactNode | undefined;
  selected?: boolean | undefined;
}) {
  return (
    <div className={classes.card} data-selected={selected || undefined}>
      <div className={classes.cardTitle}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
        {mark}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        {Array.from({ length: lines }, (_, line) => (
          <div key={line} className={classes.line} style={{ width: `${90 - line * 18}%` }} />
        ))}
      </div>
    </div>
  );
}
