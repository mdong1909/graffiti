import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./Notice.module.css";

/** One fact under a turn: its icon and the words. */
export interface TurnFootItem {
  icon: Icon;
  label: ReactNode;
}

/**
 * One quiet, dimmed line under an agent's turn: the tokens it used, a cache miss, a retry, a
 * compaction, and how long it worked when no `StepGroup`'s head says so. How long takes
 * `SHARED_CONCEPTS.duration`'s stopwatch, since a clock says when. Never a colored bar; anything that needs the reader is a `Notice`.
 * `children` end the line, for a page's own note about the turn, like a landing page's credit.
 */
export function TurnFoot({
  items,
  children,
}: {
  items: ReadonlyArray<TurnFootItem>;
  children?: ReactNode | undefined;
}) {
  return (
    <div className={classes.foot}>
      {items.map(({ icon: ItemIcon, label }, index) => (
        <span key={index} className={classes.footItem}>
          <ItemIcon size={12} />
          <span>{label}</span>
        </span>
      ))}
      {children}
    </div>
  );
}
